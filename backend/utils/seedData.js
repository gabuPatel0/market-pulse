const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const rules = require('../config/rules');
const User = require('../models/User');
const Team = require('../models/Team');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Lead = require('../models/Lead');
const Note = require('../models/Note');
const Activity = require('../models/Activity');
const { deriveCompanySize } = require('../services/company.service');
const scoringService = require('../services/scoring.service');
const campaignService = require('../services/campaign.service');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const daysAgo = (days, hour = 10) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};

const ensureUser = async ({ name, email, role, status }, passwordHash) => {
  const normalized = email.toLowerCase();
  let user = await User.findOne({ email: normalized });
  if (!user) {
    user = await User.create({
      name,
      email: normalized,
      passwordHash,
      role,
      status,
    });
  }
  return user;
};

const seedData = async () => {
  const rawPassword = process.env.SEED_USER_PASSWORD || process.env.DEMO_USER_PASSWORD || '';
  if (rawPassword.length < 6) {
    throw new Error(
      'Set SEED_USER_PASSWORD (or DEMO_USER_PASSWORD, min 6 chars) environment variable before seeding'
    );
  }

  await connectDB();

  try {
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    // 1. Seed active staff (Admin, Sales Managers, Sales Reps, Marketing Manager) + extra pending users
    const admin = await ensureUser(
      {
        name: 'System Admin',
        email: process.env.ADMIN_EMAIL || 'admin@marketpulse.in',
        role: 'Admin',
        status: 'active',
      },
      passwordHash
    );
    const mgrWest = await ensureUser(
      {
        name: 'Rahul Sharma',
        email: 'rahul.sharma@marketpulse.in',
        role: 'Sales Manager',
        status: 'active',
      },
      passwordHash
    );
    const mgrSouth = await ensureUser(
      {
        name: 'Priya Desai',
        email: 'priya.desai@marketpulse.in',
        role: 'Sales Manager',
        status: 'active',
      },
      passwordHash
    );
    const rep1 = await ensureUser(
      {
        name: 'Kiran Nair',
        email: 'kiran.nair@marketpulse.in',
        role: 'Sales Representative',
        status: 'active',
      },
      passwordHash
    );
    const rep2 = await ensureUser(
      {
        name: 'Ananya Joshi',
        email: 'ananya.joshi@marketpulse.in',
        role: 'Sales Representative',
        status: 'active',
      },
      passwordHash
    );
    const rep3 = await ensureUser(
      {
        name: 'Siddharth Kapoor',
        email: 'sid.kapoor@marketpulse.in',
        role: 'Sales Representative',
        status: 'active',
      },
      passwordHash
    );
    const marketing = await ensureUser(
      {
        name: 'Tanya Sen',
        email: 'tanya.sen@marketpulse.in',
        role: 'Marketing Manager',
        status: 'active',
      },
      passwordHash
    );

    const pendingExtras = [
      { name: 'Kavya Menon', email: 'kavya.menon@marketpulse.in' },
      { name: 'Dev Patel', email: 'dev.patel@marketpulse.in' },
      { name: 'Meera Iyer', email: 'meera.iyer@marketpulse.in' },
    ];
    for (const p of pendingExtras) {
      await ensureUser(
        { name: p.name, email: p.email, role: null, status: 'pending' },
        passwordHash
      );
    }

    // 2. Seed Teams & sync User.team
    const teamSpecs = [
      { name: 'Enterprise West', manager: mgrWest._id, members: [rep1._id, rep2._id] },
      { name: 'Mid-Market South', manager: mgrSouth._id, members: [rep3._id] },
    ];
    for (const spec of teamSpecs) {
      let team = await Team.findOne({ name: spec.name });
      if (!team) {
        team = await Team.create({ name: spec.name, manager: spec.manager });
      }
      await User.updateMany(
        { _id: { $in: [spec.manager, ...spec.members] } },
        { $set: { team: team._id } }
      );
    }

    // 3. Seed Companies
    const companySpecs = [
      {
        name: 'Apex Manufacturing Pvt Ltd',
        industry: 'Manufacturing',
        website: 'https://apexmfg.in',
        city: 'Pune',
        country: 'India',
        employeeCount: 340,
      },
      {
        name: 'FinBridge Solutions',
        industry: 'FinTech',
        website: 'https://finbridge.in',
        city: 'Bengaluru',
        country: 'India',
        employeeCount: 125,
      },
      {
        name: 'Veloce Logistics',
        industry: 'Logistics',
        website: 'https://velocelogistics.in',
        city: 'Mumbai',
        country: 'India',
        employeeCount: 85,
      },
      {
        name: 'KiteWorks SaaS',
        industry: 'SaaS',
        website: 'https://kiteworks.in',
        city: 'Hyderabad',
        country: 'India',
        employeeCount: 32,
      },
      {
        name: 'Deccan Healthcare Systems',
        industry: 'Healthcare',
        website: 'https://deccanhealth.in',
        city: 'Chennai',
        country: 'India',
        employeeCount: 480,
      },
      {
        name: 'Nirmal Retail Tech',
        industry: 'Retail',
        website: 'https://nirmalretail.in',
        city: 'Ahmedabad',
        country: 'India',
        employeeCount: 18,
      },
    ];

    const companiesByName = {};
    for (const spec of companySpecs) {
      let co = await Company.findOne({ name: spec.name });
      if (!co) {
        co = await Company.create({
          ...spec,
          size: deriveCompanySize(spec.employeeCount),
        });
      }
      companiesByName[co.name] = co;
    }

    // 4. Seed Contacts
    const contactSpecs = [
      {
        company: 'Apex Manufacturing Pvt Ltd',
        name: 'Rajesh Kulkarni',
        email: 'rajesh@apexmfg.in',
        phone: '+91-9820112233',
        jobTitle: 'VP Operations',
      },
      {
        company: 'Apex Manufacturing Pvt Ltd',
        name: 'Mehul Shah',
        email: 'mehul@apexmfg.in',
        phone: '+91-9820112244',
        jobTitle: 'CFO',
      },
      {
        company: 'FinBridge Solutions',
        name: 'Divya Krishnan',
        email: 'divya@finbridge.in',
        phone: '+91-9845001122',
        jobTitle: 'Head of Finance',
      },
      {
        company: 'Veloce Logistics',
        name: 'Nikhil Verma',
        email: 'nikhil@velocelogistics.in',
        phone: '+91-9821334455',
        jobTitle: 'Supply Chain Director',
      },
      {
        company: 'KiteWorks SaaS',
        name: 'Pooja Reddy',
        email: 'pooja@kiteworks.in',
        phone: '+91-9849223344',
        jobTitle: 'COO',
      },
      {
        company: 'Deccan Healthcare Systems',
        name: 'Suresh Subramanian',
        email: 'suresh@deccanhealth.in',
        phone: '+91-9840556677',
        jobTitle: 'IT Director',
      },
      {
        company: 'Nirmal Retail Tech',
        name: 'Amit Trivedi',
        email: 'amit@nirmalretail.in',
        phone: '+91-9825667788',
        jobTitle: 'Founder',
      },
    ];

    const contactsByEmail = {};
    for (const spec of contactSpecs) {
      let ct = await Contact.findOne({ email: spec.email.toLowerCase() });
      if (!ct) {
        ct = await Contact.create({
          company: companiesByName[spec.company]._id,
          name: spec.name,
          email: spec.email.toLowerCase(),
          phone: spec.phone,
          jobTitle: spec.jobTitle,
        });
      }
      contactsByEmail[ct.email] = ct;
    }

    // 5. Seed Campaigns & Target Accounts
    const campaignSpecs = [
      {
        name: 'Q1 Manufacturing ERP Push',
        campaignTag: 'q1-mfg-erp',
        goalEnquiries: 5,
        targetCompanySize: 'Large',
        startDate: daysAgo(15),
        endDate: daysAgo(-30),
        status: 'active',
        createdBy: marketing._id,
        targets: ['Apex Manufacturing Pvt Ltd', 'Deccan Healthcare Systems'],
      },
      {
        name: 'Mid-Market GST & Supply Chain',
        campaignTag: 'mid-gst-chain',
        goalEnquiries: 4,
        targetCompanySize: 'Medium',
        startDate: daysAgo(10),
        endDate: daysAgo(-20),
        status: 'active',
        createdBy: marketing._id,
        targets: ['FinBridge Solutions', 'Veloce Logistics'],
      },
      {
        name: 'Startup Finance Starter',
        campaignTag: 'startup-fin',
        goalEnquiries: 3,
        targetCompanySize: 'Small',
        startDate: daysAgo(2),
        endDate: daysAgo(-45),
        status: 'draft',
        createdBy: admin._id,
        targets: ['KiteWorks SaaS', 'Nirmal Retail Tech'],
      },
    ];

    const campaignsByTag = {};
    for (const spec of campaignSpecs) {
      let camp = await Campaign.findOne({ campaignTag: spec.campaignTag });
      if (!camp) {
        camp = await Campaign.create({
          name: spec.name,
          campaignTag: spec.campaignTag,
          goalEnquiries: spec.goalEnquiries,
          targetCompanySize: spec.targetCompanySize,
          startDate: spec.startDate,
          endDate: spec.endDate,
          status: spec.status,
          createdBy: spec.createdBy,
        });
      }
      campaignsByTag[camp.campaignTag] = camp;

      for (const coName of spec.targets) {
        await CampaignAccount.updateOne(
          { campaign: camp._id, company: companiesByName[coName]._id },
          { $setOnInsert: { campaign: camp._id, company: companiesByName[coName]._id } },
          { upsert: true }
        );
      }
    }

    // 6. Seed Backdated Activities & compute real Intent Scores + Campaign progress
    const activitySpecs = [
      // Apex Manufacturing: 3 sessions in 5 days -> High intent (80+)
      {
        activityId: 'seed-act-001',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-apex-1',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q1-mfg-erp',
        pageUrl: '/',
        occurredAt: daysAgo(5, 10),
      },
      {
        activityId: 'seed-act-002',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'product_visit',
        sessionId: 'seed-sess-apex-1',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q1-mfg-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(5, 11),
      },
      {
        activityId: 'seed-act-003',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-apex-2',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q1-mfg-erp',
        pageUrl: '/pricing',
        occurredAt: daysAgo(3, 14),
      },
      {
        activityId: 'seed-act-004',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'mehul@apexmfg.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-apex-3',
        anonymousVisitorId: 'seed-anon-apex-2',
        campaignTag: 'q1-mfg-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(1, 15),
      },
      {
        activityId: 'seed-act-005',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'contact_form',
        sessionId: 'seed-sess-apex-3',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q1-mfg-erp',
        pageUrl: '/contact',
        occurredAt: daysAgo(1, 16),
      },
      // FinBridge Solutions: Medium intent (50)
      {
        activityId: 'seed-act-006',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-fin-1',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: 'mid-gst-chain',
        pageUrl: '/',
        occurredAt: daysAgo(4, 9),
      },
      {
        activityId: 'seed-act-007',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-fin-1',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: 'mid-gst-chain',
        pageUrl: '/pricing',
        occurredAt: daysAgo(4, 10),
      },
      {
        activityId: 'seed-act-008',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-fin-2',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: 'mid-gst-chain',
        pageUrl: '/products',
        occurredAt: daysAgo(2, 12),
      },
      // KiteWorks SaaS: 3 sessions spread > 7 days (12d, 10d, 1d) -> NO repeat bonus
      {
        activityId: 'seed-act-009',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-kite-1',
        anonymousVisitorId: 'seed-anon-kite',
        pageUrl: '/',
        occurredAt: daysAgo(12, 10),
      },
      {
        activityId: 'seed-act-010',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        type: 'product_visit',
        sessionId: 'seed-sess-kite-2',
        anonymousVisitorId: 'seed-anon-kite',
        pageUrl: '/products',
        occurredAt: daysAgo(10, 11),
      },
      {
        activityId: 'seed-act-011',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-kite-3',
        anonymousVisitorId: 'seed-anon-kite',
        pageUrl: '/pricing',
        occurredAt: daysAgo(1, 14),
      },
    ];

    for (const act of activitySpecs) {
      const exists = await Activity.findOne({ activityId: act.activityId }).lean();
      if (!exists) {
        const comp = companiesByName[act.company];
        const cont = contactsByEmail[act.email];
        const camp = act.campaignTag ? campaignsByTag[act.campaignTag] : null;
        await Activity.create({
          activityId: act.activityId,
          company: comp._id,
          contact: cont._id,
          campaign: camp ? camp._id : null,
          campaignTag: act.campaignTag || null,
          anonymousVisitorId: act.anonymousVisitorId,
          type: act.type,
          sessionId: act.sessionId,
          pageUrl: act.pageUrl,
          occurredAt: act.occurredAt,
          pointsAwarded: 0,
        });
      }
    }

    for (const co of Object.values(companiesByName)) {
      await scoringService.calculateCompanyScore(co._id);
    }
    for (const camp of Object.values(campaignsByTag)) {
      await campaignService.evaluateCampaignProgress(camp._id);
    }

    // 7. Seed Leads & Notes
    const leadSpecs = [
      {
        title: 'Apex Plant-Wide ERP Rollout',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        assignedTo: rep1._id,
        campaign: campaignsByTag['q1-mfg-erp']._id,
        stage: 'Negotiation',
        estimatedValue: 550000,
        valueManuallyAdjusted: true,
        source: 'Campaign',
      },
      {
        title: 'FinBridge Multi-Branch Finance ERP',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        assignedTo: rep2._id,
        campaign: campaignsByTag['mid-gst-chain']._id,
        stage: 'Proposal',
        estimatedValue: rules.defaultPriceListINR.Medium,
        valueManuallyAdjusted: false,
        source: 'Website',
      },
      {
        title: 'Veloce Warehouse Suite',
        company: 'Veloce Logistics',
        email: 'nikhil@velocelogistics.in',
        assignedTo: rep3._id,
        campaign: campaignsByTag['mid-gst-chain']._id,
        stage: 'Qualified',
        estimatedValue: rules.defaultPriceListINR.Medium,
        valueManuallyAdjusted: false,
        source: 'Manual',
      },
      {
        title: 'KiteWorks Finance Starter',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        assignedTo: rep1._id,
        campaign: null,
        stage: 'Contacted',
        estimatedValue: rules.defaultPriceListINR.Small,
        valueManuallyAdjusted: false,
        source: 'Website',
      },
      {
        title: 'Deccan Hospital Inventory ERP',
        company: 'Deccan Healthcare Systems',
        email: 'suresh@deccanhealth.in',
        assignedTo: rep3._id,
        campaign: campaignsByTag['q1-mfg-erp']._id,
        stage: 'New',
        estimatedValue: rules.defaultPriceListINR.Large,
        valueManuallyAdjusted: false,
        source: 'Campaign',
      },
      {
        title: 'Nirmal POS & GST Integration',
        company: 'Nirmal Retail Tech',
        email: 'amit@nirmalretail.in',
        assignedTo: rep2._id,
        campaign: null,
        stage: 'Converted',
        estimatedValue: rules.defaultPriceListINR.Small,
        valueManuallyAdjusted: false,
        source: 'Referral',
      },
    ];

    for (const spec of leadSpecs) {
      const comp = companiesByName[spec.company];
      const cont = contactsByEmail[spec.email];
      let lead = await Lead.findOne({ title: spec.title, company: comp._id });
      if (!lead) {
        lead = await Lead.create({
          title: spec.title,
          company: comp._id,
          contact: cont._id,
          assignedTo: spec.assignedTo,
          campaign: spec.campaign,
          stage: spec.stage,
          estimatedValue: spec.estimatedValue,
          valueManuallyAdjusted: spec.valueManuallyAdjusted,
          source: spec.source,
          stageHistory: [
            { stage: 'New', changedBy: spec.assignedTo, changedAt: daysAgo(6) },
            ...(spec.stage !== 'New'
              ? [{ stage: spec.stage, changedBy: spec.assignedTo, changedAt: daysAgo(1) }]
              : []),
          ],
        });

        await Note.create({
          author: spec.assignedTo,
          company: comp._id,
          lead: lead._id,
          contact: cont._id,
          type: 'call',
          text: `Initial discovery call completed with ${cont.name} (${cont.jobTitle}).`,
        });
      }
    }

    console.log(
      'Seed complete: users, teams, companies, contacts, campaigns, activities, leads, and notes ready.'
    );
  } finally {
    await mongoose.disconnect();
  }
};

seedData().catch((err) => {
  console.error(`Failed to seed database: ${err.message}`);
  process.exit(1);
});
