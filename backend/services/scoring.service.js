const Activity = require('../models/Activity');
const Company = require('../models/Company');
const rules = require('../config/rules');
const { emitCacheInvalidation } = require('../config/socket');
const notificationService = require('./notification.service');
const AppError = require('../utils/AppError');
const { getIntentTier } = require('../utils/intentTier');
const { traceSpan, recordSpan, nowNs, elapsedMs } = require('../utils/latencyLogger');

const ACTIVITY_WEIGHT_MAP = {
  homepage_visit: rules.intentWeights.homepage,
  product_visit: rules.intentWeights.product,
  pricing_visit: rules.intentWeights.pricing,
  brochure_download: rules.intentWeights.brochure,
  contact_form: rules.intentWeights.contactForm,
};

const PAGE_VISIT_TYPES = new Set(['homepage_visit', 'product_visit', 'pricing_visit']);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const companyScoreQueues = new Map();

const runSerializedForCompany = (companyId, task) => {
  const key = String(companyId);
  const prev = companyScoreQueues.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  companyScoreQueues.set(key, next);
  return next.finally(() => {
    if (companyScoreQueues.get(key) === next) {
      companyScoreQueues.delete(key);
    }
  });
};

const calculateCompanyScore = (companyId) => {
  const queuedAt = nowNs();
  return runSerializedForCompany(companyId, async () => {
    recordSpan('scoring.queueWait', elapsedMs(queuedAt));
    return traceSpan('scoring.calc', async () => {
      const company = await Company.findById(companyId).lean();
      if (!company) {
        throw new AppError('Company not found', 404);
      }

      const activities = await Activity.find({ company: company._id })
        .select('type sessionId occurredAt pointsAwarded')
        .sort({ occurredAt: 1 })
        .lean();

      const scoreBreakdown = {
        homepage_visit: 0,
        product_visit: 0,
        pricing_visit: 0,
        brochure_download: 0,
        contact_form: 0,
        repeat_visit_bonus: 0,
        rawTotal: 0,
      };

      const seenSessionPageVisits = new Set();
      const updatesByWeight = new Map();

      for (const act of activities) {
        let pts = ACTIVITY_WEIGHT_MAP[act.type] ?? 0;
        if (PAGE_VISIT_TYPES.has(act.type) && act.sessionId) {
          const sessionPageKey = `${act.sessionId}:${act.type}`;
          if (seenSessionPageVisits.has(sessionPageKey)) {
            pts = 0;
          } else {
            seenSessionPageVisits.add(sessionPageKey);
          }
        }
        if (act.type in scoreBreakdown) {
          scoreBreakdown[act.type] += pts;
        }
        if (act.pointsAwarded !== pts) {
          if (!updatesByWeight.has(pts)) updatesByWeight.set(pts, []);
          updatesByWeight.get(pts).push(act._id);
        }
      }

      await Promise.all(
        Array.from(updatesByWeight.entries()).map(([pts, ids]) =>
          Activity.updateMany({ _id: { $in: ids } }, { $set: { pointsAwarded: pts } })
        )
      );

      let distinctSessionsInWindow = 0;
      if (activities.length > 0) {
        const timestamps = activities.map((a) => new Date(a.occurredAt).getTime());
        const latestMs = Math.max(...timestamps);
        const windowStartMs = latestMs - rules.visitWindowDays * MS_PER_DAY;
        const sessionSet = new Set();

        for (const act of activities) {
          const t = new Date(act.occurredAt).getTime();
          if (t >= windowStartMs && t <= latestMs && act.sessionId) {
            sessionSet.add(act.sessionId);
          }
        }
        distinctSessionsInWindow = sessionSet.size;
      }

      const hadBonusBefore = (company.scoreBreakdown?.repeat_visit_bonus || 0) > 0;
      const repeatBonusAwarded =
        hadBonusBefore || distinctSessionsInWindow >= rules.repeatVisitThreshold;
      scoreBreakdown.repeat_visit_bonus = repeatBonusAwarded
        ? rules.intentWeights.repeatVisitBonus
        : 0;

      const rawTotal =
        scoreBreakdown.homepage_visit +
        scoreBreakdown.product_visit +
        scoreBreakdown.pricing_visit +
        scoreBreakdown.brochure_download +
        scoreBreakdown.contact_form +
        scoreBreakdown.repeat_visit_bonus;
      scoreBreakdown.rawTotal = rawTotal;

      const capped = Math.min(rules.maxIntentScore, rawTotal);
      const intentScore = Math.max(company.intentScore || 0, capped);

      let highIntentTriggered = false;
      if (intentScore >= rules.highIntentThreshold && !company.highIntentNotified) {
        const claimed = await Company.findOneAndUpdate(
          { _id: company._id, highIntentNotified: false },
          { $set: { intentScore, scoreBreakdown, highIntentNotified: true } },
          { new: true }
        );
        if (claimed) {
          highIntentTriggered = true;
          await notificationService.onHighIntentCompany(claimed);
        } else {
          await Company.findByIdAndUpdate(company._id, {
            $set: { intentScore, scoreBreakdown },
          });
        }
      } else {
        await Company.findByIdAndUpdate(company._id, {
          $set: { intentScore, scoreBreakdown },
        });
      }

      emitCacheInvalidation(['companies', 'overview'], { entityId: company._id });

      return {
        intentScore,
        tier: getIntentTier(intentScore),
        scoreBreakdown,
        repeatBonusAwarded,
        highIntentTriggered,
      };
    });
  });
};

const onActivityRecorded = async (activity) => {
  if (!activity?.company) return null;
  return calculateCompanyScore(activity.company);
};

const onSessionIdentified = async (companyId) => {
  if (!companyId) return null;
  return calculateCompanyScore(companyId);
};

module.exports = {
  calculateCompanyScore,
  onActivityRecorded,
  onSessionIdentified,
};
