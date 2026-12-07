const formatRef = (ref, fields = ['name']) => {
  if (!ref) return null;
  if (typeof ref === 'object' && ref._id) {
    const out = { id: String(ref._id) };
    for (const field of fields) {
      if (ref[field] !== undefined) out[field] = ref[field];
    }
    return out;
  }
  return String(ref);
};

const sanitizeLead = (lead) => ({
  id: String(lead._id),
  company: formatRef(lead.company, ['name', 'size', 'archived']),
  contact: formatRef(lead.contact, ['name', 'email', 'jobTitle']),
  assignedTo: formatRef(lead.assignedTo, ['name', 'email', 'role']),
  campaign: formatRef(lead.campaign, ['name', 'campaignTag']),
  title: lead.title,
  stage: lead.stage,
  estimatedValue: lead.estimatedValue,
  valueManuallyAdjusted: Boolean(lead.valueManuallyAdjusted),
  source: lead.source || 'Manual',
  stageHistory: (lead.stageHistory || []).map((entry) => ({
    stage: entry.stage,
    changedBy: formatRef(entry.changedBy, ['name', 'email', 'role']),
    changedAt: entry.changedAt,
  })),
  createdAt: lead.createdAt,
  updatedAt: lead.updatedAt,
});

module.exports = { sanitizeLead, formatRef };
