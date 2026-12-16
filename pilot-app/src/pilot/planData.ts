import { useEffect, useState } from 'react'
import sellerData from '../pilotData.json'
import resourceCentreData from '../resourceCentreData.json'
import preStreamItemCardData from '../preStreamItemCardData.json'
import streamRaidData from '../streamRaidData.json'
import expressListingsData from '../expressListingsData.json'
import expressListingsPresetsData from '../expressListingsPresetsData.json'
import biddingTierChangesData from '../biddingTierChangesData.json'
import buyersideData from '../buyersideData.json'
import homepageBuyerSideData from '../homepageBuyerSideData.json'
import remediationRequirementInstreamBuyersideData from '../remediationRequirementInstreamBuyersideData.json'
import followSellerCardSwapBuyerSideData from '../followSellerCardSwapBuyerSideData.json'
import sellerGiveawayBuyerSideData from '../sellerGiveawayBuyerSideData.json'
import showControllerData from '../showControllerData.json'
import multiStreamV2Data from '../multiStreamV2Data.json'
import sellerOnboardingRegistrationData from '../sellerOnboardingRegistrationData.json'
import sellerOnboardingFunnelAnalysisData from '../sellerOnboardingFunnelAnalysisData.json'

export const trackingPlanDatasets = [sellerData, resourceCentreData, preStreamItemCardData, streamRaidData, expressListingsData, biddingTierChangesData, expressListingsPresetsData, buyersideData, homepageBuyerSideData, remediationRequirementInstreamBuyersideData, followSellerCardSwapBuyerSideData, sellerGiveawayBuyerSideData, showControllerData, multiStreamV2Data, sellerOnboardingRegistrationData, sellerOnboardingFunnelAnalysisData]
export type TrackingDataset = (typeof trackingPlanDatasets)[number]

const storageKey = 'telemetry-data-dictionary-active-plan'

export function getPlanId(dataset: TrackingDataset) {
  return dataset.plan['Plan ID and version']
}

export function getPlanName(dataset: TrackingDataset) {
  const product = dataset.plan['Product and URL'].split('|')[0].trim()
  if (/seller onboarding.*registration/i.test(product)) return 'Seller Onboarding & Registration'
  if (/seller onboarding funnel analysis/i.test(product)) return 'Seller Onboarding Funnel Analysis'
  if (/seller giveaway/i.test(product)) return 'Seller Giveaway_BuyerSide'
  if (/show controller/i.test(product)) return 'Show Controller'
  if (/multi-stream.*v2/i.test(product)) return 'Multi-stream-v2'
  if (/remediation requirement in-stream/i.test(product)) return 'Remediation Requirement In-stream_BuyerSide'
  if (/follow seller card swap/i.test(product)) return 'Follow Seller Card Swap_BuyerSide'
  if (/homepage analytics buyerside/i.test(product)) return 'eBay Live Homepage Analytics BuyerSide'
  if (/buyerside/i.test(product)) return 'In-stream Analytics BuyerSide'
  if (/resource centre/i.test(product)) return 'Resource Centre'
  if (/pre-stream item card/i.test(product)) return 'Pre-stream Item Card'
  if (/stream raid/i.test(product)) return 'Stream Raid'
  if (/bidding tier changes/i.test(product)) return 'Bidding Tier Changes'
  if (/express listings presets/i.test(product)) return 'Express Listings Presets'
  if (/express listings/i.test(product)) return 'Express Listings'
  if (/express listings presets/i.test(product)) return 'Express Listings Presets'
  if (/seller landing page/i.test(product)) return 'Seller Landing Page'
  return product
}

export function getActivePlanData(): TrackingDataset {
  if (typeof window === 'undefined') return sellerData
  const id = window.localStorage.getItem(storageKey)
  return trackingPlanDatasets.find(dataset => getPlanId(dataset) === id) || sellerData
}

export function selectTrackingPlan(id: string) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(storageKey, id)
  window.dispatchEvent(new Event('tracking-plan-change'))
}

export function useActiveTrackingPlan() {
  const [dataset, setDataset] = useState(getActivePlanData)
  useEffect(() => {
    const update = () => setDataset(getActivePlanData())
    window.addEventListener('tracking-plan-change', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('tracking-plan-change', update)
      window.removeEventListener('storage', update)
    }
  }, [])
  return dataset
}
