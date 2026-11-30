import { ClientRequest, Property } from '../types';
import { isRentDeal } from './format';

export interface MatchResult<T> {
  item: T;
  score: number;
  reasons: string[];
}

export function findMatchingRequests(
  prop: Property,
  requests: ClientRequest[]
): MatchResult<ClientRequest>[] {
  const results: MatchResult<ClientRequest>[] = [];
  const propArea = Number(prop.area) || 0;
  const rentDeal = isRentDeal(prop.deal);

  for (const req of requests) {
    if (prop.type && req.type && prop.type !== req.type) continue;
    if (prop.deal && req.deal && prop.deal !== req.deal) continue;

    const reqArea = Number(req.area) || 0;
    if (reqArea > 0 && propArea > 0) {
      const diffRatio = Math.abs(propArea - reqArea) / Math.max(reqArea, 1);
      if (diffRatio > 0.25) continue;
    }

    const reasons: string[] = [];
    let score = 60;

    if (rentDeal) {
      const propRent = Number(prop.rent) || 0;
      const propDeposit = Number(prop.price) || 0;
      const reqRent = Number(req.rent) || 0;
      const reqBudget = Number(req.budget) || 0;

      // Fixed bug: check BOTH deposit and rent limits independently (using || instead of &&)
      if (reqRent > 0 && propRent > reqRent * 1.1) continue;
      if (reqBudget > 0 && propDeposit > reqBudget * 1.1) continue;
      reasons.push('تناسب رهن و اجاره');
      score += 20;
    } else {
      const propPrice = Number(prop.price) || 0;
      const reqBudget = Number(req.budget) || 0;
      // Fixed bug: allow matching when reqBudget is 0 (unspecified), otherwise allow up to +5% negotiation margin
      if (reqBudget > 0 && propPrice > reqBudget * 1.05) continue;
      reasons.push(propPrice <= reqBudget || reqBudget === 0 ? 'مطابق بودجه' : 'نزدیک به بودجه (تا ۵٪)');
      score += propPrice <= reqBudget ? 25 : 15;
    }

    if (reqArea > 0 && propArea > 0) {
      const diffRatio = Math.abs(propArea - reqArea) / reqArea;
      if (diffRatio <= 0.1) {
        reasons.push('متراژ بسیار نزدیک');
        score += 10;
      } else {
        reasons.push('متراژ در بازه مجاز');
        score += 5;
      }
    }

    // Check overlapping features
    const reqFeatures = req.features || [];
    const propFeatures = prop.features || [];
    if (reqFeatures.length > 0) {
      const matchedCount = reqFeatures.filter((f) => propFeatures.includes(f)).length;
      if (matchedCount > 0) {
        reasons.push(`${matchedCount} از ${reqFeatures.length} امکانات مشترک`);
        score += Math.min(5, Math.round((matchedCount / reqFeatures.length) * 5));
      }
    }

    results.push({ item: req, score: Math.min(100, score), reasons });
  }

  return results.sort((a, b) => b.score - a.score);
}

export function findMatchingProperties(
  req: ClientRequest,
  properties: Property[]
): MatchResult<Property>[] {
  const results: MatchResult<Property>[] = [];
  const reqArea = Number(req.area) || 0;
  const rentDeal = isRentDeal(req.deal);

  for (const prop of properties) {
    if (prop.isArchived || prop.status === 'inactive') continue;
    if (req.type && prop.type && req.type !== prop.type) continue;
    if (req.deal && prop.deal && req.deal !== prop.deal) continue;

    const propArea = Number(prop.area) || 0;
    if (reqArea > 0 && propArea > 0) {
      const diffRatio = Math.abs(propArea - reqArea) / Math.max(reqArea, 1);
      if (diffRatio > 0.25) continue;
    }

    const reasons: string[] = [];
    let score = 60;

    if (rentDeal) {
      const propRent = Number(prop.rent) || 0;
      const propDeposit = Number(prop.price) || 0;
      const reqRent = Number(req.rent) || 0;
      const reqBudget = Number(req.budget) || 0;

      if (reqRent > 0 && propRent > reqRent * 1.1) continue;
      if (reqBudget > 0 && propDeposit > reqBudget * 1.1) continue;
      reasons.push('تناسب رهن و اجاره');
      score += 20;
    } else {
      const propPrice = Number(prop.price) || 0;
      const reqBudget = Number(req.budget) || 0;
      if (reqBudget > 0 && propPrice > reqBudget * 1.05) continue;
      reasons.push(propPrice <= reqBudget || reqBudget === 0 ? 'مطابق بودجه' : 'نزدیک به بودجه');
      score += propPrice <= reqBudget ? 25 : 15;
    }

    if (reqArea > 0 && propArea > 0) {
      const diffRatio = Math.abs(propArea - reqArea) / reqArea;
      if (diffRatio <= 0.1) {
        reasons.push('متراژ بسیار نزدیک');
        score += 10;
      } else {
        reasons.push('متراژ در بازه مجاز');
        score += 5;
      }
    }

    const reqFeatures = req.features || [];
    const propFeatures = prop.features || [];
    if (reqFeatures.length > 0) {
      const matchedCount = reqFeatures.filter((f) => propFeatures.includes(f)).length;
      if (matchedCount > 0) {
        reasons.push(`${matchedCount} از ${reqFeatures.length} امکانات مشترک`);
        score += Math.min(5, Math.round((matchedCount / reqFeatures.length) * 5));
      }
    }

    results.push({ item: prop, score: Math.min(100, score), reasons });
  }

  return results.sort((a, b) => b.score - a.score);
}
