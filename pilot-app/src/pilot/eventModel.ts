import { getActivePlanData, type TrackingDataset } from './planData'

export type PilotEvent = TrackingDataset['events'][number]
type Placement = TrackingDataset['placements'][number]
export type EventNameGroup = { key: string; events: PilotEvent[] }
export type EventGroupRow = { event: PilotEvent; placement: Placement | null }

const groupByEvent: Record<string, string> = {
  E02: '“Register Now” placements',
  E08: '“Join the Waitlist” placements',
  E09: '“Get Started” placements',
}

function expandIds(value: string): string[] {
  return value.split(',').flatMap(part => {
    part = part.trim().replace(/^mi:\s*/i, '')
    const match = part.trim().match(/^(\d+)[–-](\d+)$/)
    if (!match) return part.trim() ? [part.trim()] : []
    const first = Number(match[1]), last = Number(match[2])
    return last >= first && last - first < 100 ? Array.from({ length: last - first + 1 }, (_, index) => String(first + index)) : [part.trim()]
  })
}

export function groupEventsByName(events: PilotEvent[]): EventNameGroup[] {
  const groups = new Map<string, PilotEvent[]>()
  for (const event of events) {
    const key = event['Event key (proposed)'] || event.ID
    groups.set(key, [...(groups.get(key) || []), event])
  }
  return [...groups].map(([key, groupedEvents]) => ({ key, events: groupedEvents }))
}

export function eventPlacements(event: PilotEvent, data: TrackingDataset = getActivePlanData()): Placement[] {
  const sid = event['sid in document']
  const group = groupByEvent[event.ID]
  if (group) {
    const groupedPlacements = data.placements.filter(placement => placement['Placement group'] === group)
    if (groupedPlacements.length) return groupedPlacements
  }
  const miProperty = data.eventProperties.find(property => property['Event ID'] === event.ID && property.Property === 'mi') as (typeof data.eventProperties)[number] & { 'Source sample value'?: string } | undefined
  const miIds = expandIds(miProperty?.['Source sample value'] || '')
  if (miIds.length) {
    const miPlacements = data.placements.filter(placement => placement['ID source'] === 'mi' && miIds.includes(placement.ID))
    if (miPlacements.length) return miPlacements
  }
  const moduleIds = expandIds(event['Moduledtl in document'])
  if (moduleIds.length) {
    const hasMi = data.eventProperties.some(property => property['Event ID'] === event.ID && property.Property === 'mi')
    const source = hasMi ? 'mi' : 'Moduledtl'
    return data.placements.filter(placement => placement['ID source'] === source && moduleIds.includes(placement.ID))
  }
  if (sid) {
    const placement = data.placements.find(item => item['ID source'] === 'sid' && (item.ID === sid || item.ID.startsWith(`p${event.cp}.`) && item.ID.endsWith(`.l${sid}`)))
    if (placement) return [placement]
  }
  if (!sid) return []
  const moduleId = sid.match(/\.m(\d+)\./)?.[1]
  const registeredModule = data.placements.find(placement => placement['ID source'] === 'Moduledtl' && placement.ID === moduleId)
  const fullSid = /^p\d+\.m\d+\.l\d+$/.test(sid) ? sid : moduleId ? `p${event.cp}.m${moduleId}.l${sid}` : sid
  return [{
    'Placement group': 'Event row sid',
    'ID source': 'sid',
    ID: fullSid,
    'Module name': registeredModule?.['Module name'] || 'Module name not recorded',
    'Audience or source note': 'sid from event row; module name matched by module ID',
    'Document entry': sid,
  }]
}

export function eventSidDisplay(event: PilotEvent, data: TrackingDataset = getActivePlanData()): string {
  const sid = event['sid in document']
  if (!sid) return '—'
  const placement = eventPlacements(event, data).find(item => item['ID source'] === 'sid')
  return placement?.ID || sid
}

export function eventGroupRows(group: EventNameGroup, data: TrackingDataset = getActivePlanData()): EventGroupRow[] {
  const rows: EventGroupRow[] = []
  for (const event of group.events) {
    const placements = eventPlacements(event, data)
    if (placements.length) rows.push(...placements.map(placement => ({ event, placement })))
    else rows.push({ event, placement: null })
  }
  return rows
}

export function placementColumns(placement: Placement | null) {
  if (!placement) return { placement: 'Not mapped', moduleId: '—', sid: '—' }
  const sid = placement['ID source'] === 'sid' ? placement.ID : '—'
  const moduleId = placement['ID source'] === 'Moduledtl' || placement['ID source'] === 'mi' ? placement.ID : placement.ID.match(/\.m(\d+)\./)?.[1] || '—'
  return { placement: placement['Module name'], moduleId, sid }
}

export function eventType(event: PilotEvent): 'Click' | 'Module Impression' | 'Page Impression' {
  const classification = event['Family / action / kind'].toUpperCase()
  if (classification.includes('CLICK') || classification.includes('EXPAND-COLLAPSE') || classification.includes('FIELD_INPUT') || classification.includes('SELECT')) return 'Click'
  if (classification.includes('MODULE_IMP') || classification.includes('/ VIEW')) return 'Module Impression'
  return 'Page Impression'
}

export function eventPayload(event: PilotEvent, data: TrackingDataset = getActivePlanData()) {
  const [eventFamily, eventAction, actionKind] = event['Family / action / kind'].split(' / ')
  const properties = data.eventProperties.filter(property => property['Event ID'] === event.ID)
  const eventProperty: Record<string, string | string[]> = {}
  const placements = eventPlacements(event, data)
  for (const property of properties) {
    const name = property.Property
    if (name.toLowerCase() === 'sid') {
      const ids = placements.filter(placement => placement['ID source'] === 'sid').map(placement => placement.ID)
      eventProperty[name] = ids.length > 1 ? ids : ids[0] || event['sid in document'] || ' '
    }
    else if (name === 'mi') eventProperty[name] = placements.filter(placement => placement['ID source'] === 'mi').map(placement => placement.ID)[0] || (property as typeof property & { 'Source sample value'?: string })['Source sample value'] || ' '
    else if (name === 'Moduledtl') eventProperty[name] = expandIds(event['Moduledtl in document'])
    else {
      const samples = property as typeof property & { 'PDF sample value'?: string; 'Source sample value'?: string }
      eventProperty[name] = samples['Source sample value'] || samples['PDF sample value'] || ' '
    }
  }
  // Some click rows carry a SID in the source workbook without listing `sid`
  // under “Properties to specify”. Keep that source identifier in the payload.
  if (event['sid in document'] && !Object.hasOwn(eventProperty, 'sid')) {
    const ids = placements
      .filter(placement => placement['ID source'] === 'sid')
      .map(placement => placement.ID)
    eventProperty.sid = ids.length > 1 ? ids : ids[0] || event['sid in document']
  }
  return {
    eventFamily: eventFamily && eventFamily !== 'Not recorded' ? eventFamily : ' ',
    ...(actionKind ? { eventAction, actionKind } : { eventAction }),
    cp: event.cp,
    eventProperty,
  }
}
