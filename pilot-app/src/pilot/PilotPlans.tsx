import { useEffect, useState } from 'react'
import { getPlanId, getPlanName, selectTrackingPlan, trackingPlanDatasets, useActiveTrackingPlan } from './planData'

function versionOf(planId: string) {
  return planId.match(/v\d+(?:\.\d+)?/i)?.[0] || 'Draft'
}

function ownerInitials(owners: string) {
  const firstOwner = owners.split('|')[0].split(':').at(-1)?.trim() || ''
  return firstOwner.split(/\s+/).map(name => name[0] || '').join('').slice(0, 2).toUpperCase()
}

export default function PilotPlans() {
  const data = useActiveTrackingPlan()
  const plan = data.plan
  const [tab, setTab] = useState('Plan Overview')
  const [search, setSearch] = useState('')
  useEffect(() => setTab('Plan Overview'), [data])
  const matches = trackingPlanDatasets.filter(dataset =>
    `${getPlanName(dataset)} ${dataset.plan['Plan ID and version']}`.toLowerCase().includes(search.toLowerCase()),
  )
  const activeId = getPlanId(data)
  const kpis = (plan.KPIs || '').split(/;\s*|\n+/).map((kpi: string) => kpi.trim()).filter(Boolean)
  const approvedCount = trackingPlanDatasets.filter(dataset => dataset.plan.Status === 'Approved').length
  const reviewCount = trackingPlanDatasets.filter(dataset => /review/i.test(dataset.plan.Status)).length
  const draftCount = trackingPlanDatasets.filter(dataset => /draft/i.test(dataset.plan.Status)).length
  const stats: [string, string, string, string, string][] = [
    ['▣', 'Total Plans', String(trackingPlanDatasets.length), '', 'blue'],
    ['✓', 'Approved', String(approvedCount), '', 'green'],
    ['▤', 'In Review', String(reviewCount), '', 'purple'],
    ['✎', 'Draft', String(draftCount), '', 'gray'],
    ['⊘', 'Deprecated', '0', '', 'red'],
  ]
  const platforms = plan.Platforms.split(/\s*\|\s*|\s*\/\s*/).filter(Boolean)
  const platformCards = [platforms[0] || 'Not specified', platforms[1] || 'Not specified', platforms.slice(2).join(' / ') || 'Not specified']

  return <div className="catalog-page plans-page">
    <h1>Tracking Plans</h1>
    <p className="subtitle">Plan, define, and govern the instrumentation for {getPlanName(data)}.</p>
    <div className="info-banner plans-info"><div className="info-symbol">ⓘ</div><strong>Why Tracking Plans?</strong><span className="info-divider"/><p>This catalog links each business goal to its events, properties, placement IDs, and review decisions. Select either plan to inspect its details.</p></div>
    <div className="catalog-stats plan-stats">{stats.map(([icon,label,value,note,color])=><div className="catalog-stat" key={label}><span className={`catalog-stat-icon ${color}`}>{icon}</span><div><strong>{label}</strong><b>{value} <small>{note}</small></b></div></div>)}</div>
    <div className="plans-layout">
      <section className="plans-list-panel">
        <div className="plans-list-title"><h2>All Tracking Plans ({trackingPlanDatasets.length})</h2><button className="primary-button pilot-disabled" disabled title="Creation is unavailable here">＋ &nbsp;Create Tracking Plan</button></div>
        <div className="plans-search-row"><label className="catalog-input">⌕ <input aria-label="Search plans" placeholder="Search by plan or ID" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="plans-select"><span>Tracking plan</span><select aria-label="Select tracking plan" value={activeId} onChange={event=>selectTrackingPlan(event.target.value)}>{trackingPlanDatasets.map(dataset=><option key={getPlanId(dataset)} value={getPlanId(dataset)}>{getPlanName(dataset)}</option>)}</select></label></div>
        <div className="catalog-table-wrap"><table className="catalog-table plans-table"><thead><tr>{['Plan name','Product area','Events','Owner','Version','Platform','Status'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{matches.map(dataset=>{
          const datasetPlan=dataset.plan
          const id=getPlanId(dataset)
          const name=getPlanName(dataset)
          const badge=datasetPlan.Status==='Approved'?'implemented':'draft'
          return <tr key={id} className={id===activeId?'row-selected':''} onClick={()=>selectTrackingPlan(id)}><td><strong>{name}</strong></td><td>eBay Live</td><td>{dataset.events.length}</td><td><span className="initials dark">{ownerInitials(datasetPlan.Owners)}</span></td><td>{versionOf(id)}</td><td>{datasetPlan.Platforms}</td><td><span className={`catalog-badge ${badge}`}>{datasetPlan.Status}</span></td></tr>
        })}</tbody></table>{!matches.length&&<div className="catalog-empty">No matching plans.</div>}</div>
        <div className="pagination"><span>Showing {matches.length} of {trackingPlanDatasets.length} plans</span></div>
      </section>
      <section className="plan-detail-panel">
        <div className="plan-detail-head"><div><h2>{getPlanName(data)} <span className="version-pill">{versionOf(activeId)}</span> <span className={`catalog-badge ${plan.Status==='Approved'?'implemented':'draft'}`}>{plan.Status}</span></h2><p>{plan['Business goal']}</p></div><div className="plan-actions"><button className="pilot-disabled" disabled>Edit</button><button className="pilot-disabled" disabled>Export JSON Schema</button></div></div>
        <div className="detail-tabs plan-tabs">{['Plan Overview',`Events (${data.events.length})`,`Properties (${data.properties.length})`,'Platform Coverage','Approval History','Open Questions'].map(x=><button className={tab===x?'on':''} onClick={()=>setTab(x)} key={x}>{x}</button>)}</div>
        {tab==='Plan Overview'&&<div className="plan-overview">
          <div className="mini-card"><h3>◎ &nbsp;Business Goals</h3><p>{plan['Business goal']}</p><p className="pilot-detail-note">{plan.Owners}</p></div>
          <div className="mini-card"><h3>▥ &nbsp;KPI Mapping</h3><ul>{kpis.map(x=><li key={x}>{x.replace(/^KPI_\d+:\s*/,'')}</li>)}</ul></div>
          <div className="mini-card"><h3>ϟ &nbsp;Required Events ({data.events.length}) <button onClick={()=>setTab(`Events (${data.events.length})`)}>View all →</button></h3><table className="mini-table"><thead><tr><th>Event name</th><th>Action</th></tr></thead><tbody>{data.events.slice(0,4).map(e=><tr key={e.ID}><td>{e['Event key (proposed)']}</td><td>{e['Family / action / kind'].split(' / ').slice(1).join(' / ')}</td></tr>)}</tbody></table></div>
          <div className="mini-card"><h3>▱ &nbsp;Required Properties ({data.properties.length}) <button onClick={()=>setTab(`Properties (${data.properties.length})`)}>View all →</button></h3><table className="mini-table"><thead><tr><th>Property</th><th>Type</th></tr></thead><tbody>{data.properties.slice(0,4).map(p=><tr key={p.Property}><td>{p.Property}</td><td>{p['Type and allowed values'].split(':')[0]}</td></tr>)}</tbody></table></div>
          <div className="mini-card"><h3>▣ &nbsp;Platform Coverage</h3><div className="platforms">{platformCards.map((platform,index)=><div key={`${platform}-${index}`} className={platform==='Not specified'?'pilot-disabled':''}><b>{index===0?'▣':index===1?'●':'♟'}</b><strong>{platform}</strong><span>{platform==='Not specified'?'Not specified':'✓  In Scope'}</span></div>)}</div></div>
          <div className="mini-card"><h3>◷ &nbsp;Approval History</h3><p>Status: {plan.Status}. Approval date and signoff evidence are not recorded. {plan['Telemetry Review']}.</p></div>
        </div>}
        {tab.startsWith('Events')&&<div className="plan-tab-content"><h3>Events in this plan</h3><table className="mini-table"><thead><tr><th>Event key</th><th>Trigger</th><th>Engineering</th><th>Evidence</th></tr></thead><tbody>{data.events.map(e=><tr key={e.ID}><td>{e['Event key (proposed)']}</td><td>{e.Trigger}</td><td>{e['Engineering state']}</td><td>{e['Evidence state']}</td></tr>)}</tbody></table></div>}
        {tab.startsWith('Properties')&&<div className="plan-tab-content"><h3>Event properties</h3><table className="mini-table"><thead><tr><th>Property</th><th>Type</th><th>Requirement</th></tr></thead><tbody>{data.properties.map(p=><tr key={p.Property}><td>{p.Property}</td><td>{p['Type and allowed values']}</td><td>{p['Required and decision']}</td></tr>)}</tbody></table></div>}
        {tab==='Platform Coverage'&&<div className="plan-tab-content"><h3>Platform and placement coverage</h3><p>Platform scope and placement identifiers are carried over from the source plan.</p><table className="mini-table"><thead><tr><th>Placement</th><th>Source</th><th>ID</th><th>Module</th></tr></thead><tbody>{data.placements.map((p,i)=><tr key={i}><td>{p['Placement group']}</td><td>{p['ID source']}</td><td>{p.ID}</td><td>{p['Module name']}</td></tr>)}</tbody></table></div>}
        {tab==='Approval History'&&<div className="plan-tab-content"><h3>Approval history</h3><p>Plan status: {plan.Status}. Approval date and signoff evidence are not recorded in the workbook.</p></div>}
        {tab==='Open Questions'&&<div className="plan-tab-content"><h3>Review and import questions</h3><table className="mini-table"><thead><tr><th>Decision or gap</th><th>Owner</th><th>State</th></tr></thead><tbody>{data.openQuestions.map((q,i)=><tr key={i}><td>{q['Decision or gap']}</td><td>{q.Owner}</td><td>{q['Document state']}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  </div>
}
