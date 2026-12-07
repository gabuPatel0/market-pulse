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
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const { deriveCompanySize } = require('../services/company.service');
const scoringService = require('../services/scoring.service');
const campaignService = require('../services/campaign.service');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ALL_MODELS = [
  User,
  Team,
  Company,
  Contact,
  Campaign,
  CampaignAccount,
  Activity,
  Lead,
  Note,
  Task,
  Notification,
];

const daysAgo = (days, hour = 10) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};

const hoursFromNow = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000);

const upsertDoc = (Model, filter, insertDoc) =>
  Model.findOneAndUpdate(
    filter,
    { $setOnInsert: insertDoc },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

const seedDatabase = async ({ reset = false } = {}) => {
  const rawPassword = process.env.SEED_USER_PASSWORD || process.env.DEMO_USER_PASSWORD || '';
  if (rawPassword.length < 6) {
    throw new Error(
      'Set SEED_USER_PASSWORD (or DEMO_USER_PASSWORD, min 6 chars) in environment or .env before seeding'
    );
  }

  await connectDB();

  try {
    if (reset) {
      await Promise.all(ALL_MODELS.map((Model) => Model.deleteMany({})));
    }
    await Promise.all(ALL_MODELS.map((Model) => Model.syncIndexes()));

    const passwordHash = await bcrypt.hash(rawPassword, 12);

    // 1. Users (AD-10): Admin, Sales Manager, 2 active Sales Reps, Marketing Manager, 1 Pending user
    const admin = await upsertDoc(
      User,
      { email: (process.env.ADMIN_EMAIL || 'admin@marketpulse.in').trim().toLowerCase() },
      {
        name: 'System Admin',
        email: (process.env.ADMIN_EMAIL || 'admin@marketpulse.in').trim().toLowerCase(),
        passwordHash,
        role: 'Admin',
        status: 'active',
      }
    );

    const salesManager = await upsertDoc(
      User,
      { email: 'rahul.sharma@marketpulse.in' },
      {
        name: 'Rahul Sharma',
        email: 'rahul.sharma@marketpulse.in',
        passwordHash,
        role: 'Sales Manager',
        status: 'active',
      }
    );

    const rep1 = await upsertDoc(
      User,
      { email: 'kiran.nair@marketpulse.in' },
      {
        name: 'Kiran Nair',
        email: 'kiran.nair@marketpulse.in',
        passwordHash,
        role: 'Sales Representative',
        status: 'active',
      }
    );

    const rep2 = await upsertDoc(
      User,
      { email: 'ananya.joshi@marketpulse.in' },
      {
        name: 'Ananya Joshi',
        email: 'ananya.joshi@marketpulse.in',
        passwordHash,
        role: 'Sales Representative',
        status: 'active',
      }
    );

    const marketing = await upsertDoc(
      User,
      { email: 'tanya.sen@marketpulse.in' },
      {
        name: 'Tanya Sen',
        email: 'tanya.sen@marketpulse.in',
        passwordHash,
        role: 'Marketing Manager',
        status: 'active',
      }
    );

    await upsertDoc(
      User,
      { email: 'kavya.menon@marketpulse.in' },
      {
        name: 'Kavya Menon',
        email: 'kavya.menon@marketpulse.in',
        passwordHash,
        role: null,
        status: 'pending',
      }
    );

    // 2. Team & User.team linkage
    const team = await upsertDoc(
      Team,
      { name: 'Enterprise & Growth Sales' },
      { name: 'Enterprise & Growth Sales', manager: salesManager._id }
    );
    await User.updateMany(
      { _id: { $in: [salesManager._id, rep1._id, rep2._id] } },
      { $set: { team: team._id } }
    );

    // 3. Companies (Small, Medium, Large + 1 archived)
    const companySpecs = [
      {
        name: 'Apex Manufacturing Pvt Ltd',
        industry: 'Manufacturing',
        website: 'https://apexmfg.in',
        city: 'Pune',
        country: 'India',
        employeeCount: 340,
        archived: false,
      },
      {
        name: 'Deccan Healthcare Systems',
        industry: 'Healthcare',
        website: 'https://deccanhealth.in',
        city: 'Chennai',
        country: 'India',
        employeeCount: 480,
        archived: false,
      },
      {
        name: 'FinBridge Solutions',
        industry: 'FinTech',
        website: 'https://finbridge.in',
        city: 'Bengaluru',
        country: 'India',
        employeeCount: 125,
        archived: false,
      },
      {
        name: 'Veloce Logistics',
        industry: 'Logistics',
        website: 'https://velocelogistics.in',
        city: 'Mumbai',
        country: 'India',
        employeeCount: 85,
        archived: false,
      },
      {
        name: 'KiteWorks SaaS',
        industry: 'SaaS',
        website: 'https://kiteworks.in',
        city: 'Hyderabad',
        country: 'India',
        employeeCount: 32,
        archived: false,
      },
      {
        name: 'Nirmal Retail Tech',
        industry: 'Retail',
        website: 'https://nirmalretail.in',
        city: 'Ahmedabad',
        country: 'India',
        employeeCount: 18,
        archived: false,
      },
      {
        name: 'Surya Pharma Ltd',
        industry: 'Pharmaceuticals',
        website: 'https://suryapharma.in',
        city: 'Vadodara',
        country: 'India',
        employeeCount: 190,
        archived: false,
      },
      {
        name: 'Zenith Legacy Corp',
        industry: 'Textiles',
        website: 'https://zenithlegacy.in',
        city: 'Surat',
        country: 'India',
        employeeCount: 28,
        archived: true,
      },
    ];

    const companiesByName = {};
    for (const spec of companySpecs) {
      const co = await upsertDoc(
        Company,
        { name: spec.name },
        { ...spec, size: deriveCompanySize(spec.employeeCount) }
      );
      companiesByName[co.name] = co;
    }

    // 4. Contacts (2-3 contacts per active company + archived company contact)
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
        company: 'Apex Manufacturing Pvt Ltd',
        name: 'Sneha Deshpande',
        email: 'sneha@apexmfg.in',
        phone: '+91-9820112255',
        jobTitle: 'Procurement Head',
      },
      {
        company: 'Deccan Healthcare Systems',
        name: 'Suresh Subramanian',
        email: 'suresh@deccanhealth.in',
        phone: '+91-9840556677',
        jobTitle: 'IT Director',
      },
      {
        company: 'Deccan Healthcare Systems',
        name: 'Lakshmi Narayanan',
        email: 'lakshmi@deccanhealth.in',
        phone: '+91-9840556688',
        jobTitle: 'Finance Controller',
      },
      {
        company: 'FinBridge Solutions',
        name: 'Divya Krishnan',
        email: 'divya@finbridge.in',
        phone: '+91-9845001122',
        jobTitle: 'Head of Finance',
      },
      {
        company: 'FinBridge Solutions',
        name: 'Karthik Bhat',
        email: 'karthik@finbridge.in',
        phone: '+91-9845001133',
        jobTitle: 'VP Engineering',
      },
      {
        company: 'Veloce Logistics',
        name: 'Nikhil Verma',
        email: 'nikhil@velocelogistics.in',
        phone: '+91-9821334455',
        jobTitle: 'Supply Chain Director',
      },
      {
        company: 'Veloce Logistics',
        name: 'Aditi Rao',
        email: 'aditi@velocelogistics.in',
        phone: '+91-9821334466',
        jobTitle: 'Operations Manager',
      },
      {
        company: 'KiteWorks SaaS',
        name: 'Pooja Reddy',
        email: 'pooja@kiteworks.in',
        phone: '+91-9849223344',
        jobTitle: 'COO',
      },
      {
        company: 'KiteWorks SaaS',
        name: 'Varun Gupta',
        email: 'varun@kiteworks.in',
        phone: '+91-9849223355',
        jobTitle: 'Head of Ops',
      },
      {
        company: 'Nirmal Retail Tech',
        name: 'Amit Trivedi',
        email: 'amit@nirmalretail.in',
        phone: '+91-9825667788',
        jobTitle: 'Founder',
      },
      {
        company: 'Nirmal Retail Tech',
        name: 'Ritu Patel',
        email: 'ritu@nirmalretail.in',
        phone: '+91-9825667799',
        jobTitle: 'Accounts Lead',
      },
      {
        company: 'Surya Pharma Ltd',
        name: 'Harish Mehta',
        email: 'harish@suryapharma.in',
        phone: '+91-9824001122',
        jobTitle: 'Plant Controller',
      },
      {
        company: 'Surya Pharma Ltd',
        name: 'Nandini Joshi',
        email: 'nandini@suryapharma.in',
        phone: '+91-9824001133',
        jobTitle: 'Compliance Lead',
      },
      {
        company: 'Zenith Legacy Corp',
        name: 'Mahesh Parekh',
        email: 'mahesh@zenithlegacy.in',
        phone: '+91-9825110099',
        jobTitle: 'Director',
      },
    ];

    const contactsByEmail = {};
    for (const spec of contactSpecs) {
      const email = spec.email.toLowerCase();
      const ct = await upsertDoc(
        Contact,
        { email },
        {
          company: companiesByName[spec.company]._id,
          name: spec.name,
          email,
          phone: spec.phone,
          jobTitle: spec.jobTitle,
        }
      );
      contactsByEmail[ct.email] = ct;
    }

    // 5. Campaigns (AD-13)
    const campaignSpecs = [
      {
        name: 'Q4 Enterprise ERP Rollout',
        campaignTag: 'q4-enterprise-erp',
        goalEnquiries: 3,
        targetCompanySize: 'Large',
        startDate: daysAgo(15),
        endDate: daysAgo(-30),
        status: 'active',
        createdBy: marketing._id,
        targets: ['Apex Manufacturing Pvt Ltd', 'Deccan Healthcare Systems'],
      },
      {
        name: 'SMB FastTrack GST & Finance',
        campaignTag: 'smb-fasttrack',
        goalEnquiries: 4,
        targetCompanySize: 'Small',
        startDate: daysAgo(10),
        endDate: daysAgo(-25),
        status: 'active',
        createdBy: marketing._id,
        targets: ['KiteWorks SaaS', 'Nirmal Retail Tech'],
      },
    ];

    const campaignsByTag = {};
    for (const spec of campaignSpecs) {
      const camp = await upsertDoc(
        Campaign,
        { campaignTag: spec.campaignTag },
        {
          name: spec.name,
          campaignTag: spec.campaignTag,
          goalEnquiries: spec.goalEnquiries,
          targetCompanySize: spec.targetCompanySize,
          startDate: spec.startDate,
          endDate: spec.endDate,
          status: spec.status,
          createdBy: spec.createdBy,
        }
      );
      campaignsByTag[camp.campaignTag] = camp;

      for (const coName of spec.targets) {
        await upsertDoc(
          CampaignAccount,
          { campaign: camp._id, company: companiesByName[coName]._id },
          { campaign: camp._id, company: companiesByName[coName]._id }
        );
      }
    }

    // 6. Leads across all 7 stages + multi-type Notes (AD-6, AD-11, AD-12)
    const leadSpecs = [
      {
        title: 'Apex Plant-Wide ERP Rollout',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        assignedTo: rep1._id,
        campaign: campaignsByTag['q4-enterprise-erp']._id,
        stage: 'Negotiation',
        estimatedValue: 550000,
        valueManuallyAdjusted: true,
        source: 'Campaign',
        notes: [
          { type: 'call', text: 'Reviewed multi-plant GST & BOM rollout scope with VP Ops.' },
          { type: 'meeting', text: 'Technical architecture walkthrough with CFO and IT.' },
        ],
      },
      {
        title: 'Deccan Hospital Inventory ERP',
        company: 'Deccan Healthcare Systems',
        email: 'suresh@deccanhealth.in',
        assignedTo: rep2._id,
        campaign: campaignsByTag['q4-enterprise-erp']._id,
        stage: 'New',
        estimatedValue: rules.defaultPriceListINR.Large,
        valueManuallyAdjusted: false,
        source: 'Campaign',
        notes: [{ type: 'note', text: 'High intent detected after pricing & brochure views.' }],
      },
      {
        title: 'FinBridge Multi-Branch Finance ERP',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        assignedTo: rep1._id,
        campaign: null,
        stage: 'Proposal',
        estimatedValue: 185000,
        valueManuallyAdjusted: true,
        source: 'Website',
        notes: [{ type: 'email', text: 'Sent annual INR licensing proposal for 125 employees.' }],
      },
      {
        title: 'Veloce Warehouse Suite',
        company: 'Veloce Logistics',
        email: 'nikhil@velocelogistics.in',
        assignedTo: rep2._id,
        campaign: null,
        stage: 'Qualified',
        estimatedValue: rules.defaultPriceListINR.Medium,
        valueManuallyAdjusted: false,
        source: 'Manual',
        notes: [{ type: 'call', text: 'Confirmed warehouse bin barcode requirement.' }],
      },
      {
        title: 'KiteWorks Finance Starter',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        assignedTo: rep1._id,
        campaign: campaignsByTag['smb-fasttrack']._id,
        stage: 'Contacted',
        estimatedValue: rules.defaultPriceListINR.Small,
        valueManuallyAdjusted: false,
        source: 'Campaign',
        notes: [{ type: 'email', text: 'Shared starter onboarding checklist.' }],
      },
      {
        title: 'Nirmal POS & GST Integration',
        company: 'Nirmal Retail Tech',
        email: 'amit@nirmalretail.in',
        assignedTo: rep2._id,
        campaign: campaignsByTag['smb-fasttrack']._id,
        stage: 'Converted',
        estimatedValue: rules.defaultPriceListINR.Small,
        valueManuallyAdjusted: false,
        source: 'Referral',
        notes: [{ type: 'meeting', text: 'Signed annual INR 50,000 licensing order.' }],
      },
      {
        title: 'Surya Legacy Batch Upgrade',
        company: 'Surya Pharma Ltd',
        email: 'harish@suryapharma.in',
        assignedTo: rep1._id,
        campaign: null,
        stage: 'Lost',
        estimatedValue: rules.defaultPriceListINR.Medium,
        valueManuallyAdjusted: false,
        source: 'Manual',
        notes: [
          { type: 'note', text: 'Customer deferred ERP replacement until next fiscal year.' },
        ],
      },
    ];

    const leadsByTitle = {};
    for (const spec of leadSpecs) {
      const comp = companiesByName[spec.company];
      const cont = contactsByEmail[spec.email];
      const lead = await upsertDoc(
        Lead,
        { title: spec.title, company: comp._id },
        {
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
        }
      );
      leadsByTitle[lead.title] = lead;

      for (const noteSpec of spec.notes) {
        await upsertDoc(
          Note,
          { lead: lead._id, text: noteSpec.text },
          {
            author: spec.assignedTo,
            company: comp._id,
            lead: lead._id,
            contact: cont._id,
            type: noteSpec.type,
            text: noteSpec.text,
          }
        );
      }
    }

    // 7. Backdated 10-Day Activities (AD-4, AD-18, AD-20)
    const activitySpecs = [
      // Apex Manufacturing: 3+ sessions in 7 days + repeat bonus (+10) -> rawTotal 135, capped 100 (High)
      {
        activityId: 'seed-apex-01',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-apex-1',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/',
        occurredAt: daysAgo(6, 10),
      },
      {
        activityId: 'seed-apex-02',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'product_visit',
        sessionId: 'seed-sess-apex-1',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(6, 11),
      },
      {
        activityId: 'seed-apex-03',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-apex-2',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/pricing',
        occurredAt: daysAgo(4, 14),
      },
      {
        activityId: 'seed-apex-04',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'mehul@apexmfg.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-apex-2',
        anonymousVisitorId: 'seed-anon-apex-2',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(4, 15),
      },
      {
        activityId: 'seed-apex-05',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'sneha@apexmfg.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-apex-3',
        anonymousVisitorId: 'seed-anon-apex-3',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(2, 12),
      },
      {
        activityId: 'seed-apex-06',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'rajesh@apexmfg.in',
        type: 'contact_form',
        sessionId: 'seed-sess-apex-3',
        anonymousVisitorId: 'seed-anon-apex',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/contact',
        occurredAt: daysAgo(2, 13),
      },
      {
        activityId: 'seed-apex-07',
        company: 'Apex Manufacturing Pvt Ltd',
        email: 'mehul@apexmfg.in',
        type: 'contact_form',
        sessionId: 'seed-sess-apex-4',
        anonymousVisitorId: 'seed-anon-apex-2',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/contact',
        occurredAt: daysAgo(1, 16),
      },
      // Deccan Healthcare: 3 sessions within 7 days -> High intent (5+10+20+15+30 + 10 repeat bonus = 90)
      {
        activityId: 'seed-deccan-01',
        company: 'Deccan Healthcare Systems',
        email: 'suresh@deccanhealth.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-dec-1',
        anonymousVisitorId: 'seed-anon-dec',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/',
        occurredAt: daysAgo(5, 9),
      },
      {
        activityId: 'seed-deccan-02',
        company: 'Deccan Healthcare Systems',
        email: 'suresh@deccanhealth.in',
        type: 'product_visit',
        sessionId: 'seed-sess-dec-1',
        anonymousVisitorId: 'seed-anon-dec',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(5, 10),
      },
      {
        activityId: 'seed-deccan-03',
        company: 'Deccan Healthcare Systems',
        email: 'lakshmi@deccanhealth.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-dec-2',
        anonymousVisitorId: 'seed-anon-dec-2',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/pricing',
        occurredAt: daysAgo(3, 11),
      },
      {
        activityId: 'seed-deccan-04',
        company: 'Deccan Healthcare Systems',
        email: 'suresh@deccanhealth.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-dec-3',
        anonymousVisitorId: 'seed-anon-dec',
        campaignTag: 'q4-enterprise-erp',
        pageUrl: '/products',
        occurredAt: daysAgo(1, 12),
      },
      // FinBridge Solutions -> Medium intent (50)
      {
        activityId: 'seed-fin-01',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-fin-1',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: null,
        pageUrl: '/',
        occurredAt: daysAgo(4, 10),
      },
      {
        activityId: 'seed-fin-02',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'product_visit',
        sessionId: 'seed-sess-fin-1',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: null,
        pageUrl: '/products',
        occurredAt: daysAgo(4, 11),
      },
      {
        activityId: 'seed-fin-03',
        company: 'FinBridge Solutions',
        email: 'divya@finbridge.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-fin-2',
        anonymousVisitorId: 'seed-anon-fin',
        campaignTag: null,
        pageUrl: '/pricing',
        occurredAt: daysAgo(2, 15),
      },
      {
        activityId: 'seed-fin-04',
        company: 'FinBridge Solutions',
        email: 'karthik@finbridge.in',
        type: 'brochure_download',
        sessionId: 'seed-sess-fin-2',
        anonymousVisitorId: 'seed-anon-fin-2',
        campaignTag: null,
        pageUrl: '/products',
        occurredAt: daysAgo(2, 16),
      },
      // Veloce Logistics -> Medium intent (40)
      {
        activityId: 'seed-vel-01',
        company: 'Veloce Logistics',
        email: 'nikhil@velocelogistics.in',
        type: 'product_visit',
        sessionId: 'seed-sess-vel-1',
        anonymousVisitorId: 'seed-anon-vel',
        campaignTag: null,
        pageUrl: '/products',
        occurredAt: daysAgo(3, 12),
      },
      {
        activityId: 'seed-vel-02',
        company: 'Veloce Logistics',
        email: 'aditi@velocelogistics.in',
        type: 'contact_form',
        sessionId: 'seed-sess-vel-2',
        anonymousVisitorId: 'seed-anon-vel-2',
        campaignTag: null,
        pageUrl: '/contact',
        occurredAt: daysAgo(1, 17),
      },
      // KiteWorks SaaS: 3 sessions spanning 10 days (10d, 9d, 1d -> no repeat bonus, score 35 Low)
      {
        activityId: 'seed-kite-01',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        type: 'homepage_visit',
        sessionId: 'seed-sess-kite-1',
        anonymousVisitorId: 'seed-anon-kite',
        campaignTag: 'smb-fasttrack',
        pageUrl: '/',
        occurredAt: daysAgo(10, 10),
      },
      {
        activityId: 'seed-kite-02',
        company: 'KiteWorks SaaS',
        email: 'pooja@kiteworks.in',
        type: 'product_visit',
        sessionId: 'seed-sess-kite-2',
        anonymousVisitorId: 'seed-anon-kite',
        campaignTag: 'smb-fasttrack',
        pageUrl: '/products',
        occurredAt: daysAgo(9, 11),
      },
      {
        activityId: 'seed-kite-03',
        company: 'KiteWorks SaaS',
        email: 'varun@kiteworks.in',
        type: 'pricing_visit',
        sessionId: 'seed-sess-kite-3',
        anonymousVisitorId: 'seed-anon-kite-2',
        campaignTag: 'smb-fasttrack',
        pageUrl: '/pricing',
        occurredAt: daysAgo(1, 14),
      },
      // Nirmal Retail Tech: Low intent (30 from smb-fasttrack enquiry)
      {
        activityId: 'seed-nirmal-01',
        company: 'Nirmal Retail Tech',
        email: 'amit@nirmalretail.in',
        type: 'contact_form',
        sessionId: 'seed-sess-nir-1',
        anonymousVisitorId: 'seed-anon-nir',
        campaignTag: 'smb-fasttrack',
        pageUrl: '/contact',
        occurredAt: daysAgo(2, 11),
      },
    ];

    for (const act of activitySpecs) {
      const comp = companiesByName[act.company];
      const cont = contactsByEmail[act.email];
      const camp = act.campaignTag ? campaignsByTag[act.campaignTag] : null;
      await upsertDoc(
        Activity,
        { activityId: act.activityId },
        {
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
        }
      );
    }

    for (const co of Object.values(companiesByName)) {
      await scoringService.calculateCompanyScore(co._id);
    }
    for (const camp of Object.values(campaignsByTag)) {
      await campaignService.evaluateCampaignProgress(camp._id);
    }

    // 8. Tasks in pending, in_progress, and completed states (1 due in 6h for startup catch-up)
    const taskSpecs = [
      {
        title: 'Prepare custom BOM walkthrough for Apex CFO',
        assignedTo: rep1._id,
        createdBy: salesManager._id,
        company: companiesByName['Apex Manufacturing Pvt Ltd']._id,
        lead: leadsByTitle['Apex Plant-Wide ERP Rollout']._id,
        dueDate: hoursFromNow(6),
        status: 'pending',
        dueSoonNotified: false,
      },
      {
        title: 'Follow up FinBridge annual seat count',
        assignedTo: rep1._id,
        createdBy: rep1._id,
        company: companiesByName['FinBridge Solutions']._id,
        lead: leadsByTitle['FinBridge Multi-Branch Finance ERP']._id,
        dueDate: hoursFromNow(48),
        status: 'in_progress',
        dueSoonNotified: false,
      },
      {
        title: 'Deliver Deccan Healthcare module datasheet',
        assignedTo: rep2._id,
        createdBy: salesManager._id,
        company: companiesByName['Deccan Healthcare Systems']._id,
        lead: leadsByTitle['Deccan Hospital Inventory ERP']._id,
        dueDate: daysAgo(-3),
        status: 'pending',
        dueSoonNotified: false,
      },
      {
        title: 'Close GST onboarding checklist for Nirmal Retail',
        assignedTo: rep2._id,
        createdBy: rep2._id,
        company: companiesByName['Nirmal Retail Tech']._id,
        lead: leadsByTitle['Nirmal POS & GST Integration']._id,
        dueDate: daysAgo(1),
        status: 'completed',
        dueSoonNotified: true,
      },
    ];

    for (const taskSpec of taskSpecs) {
      await upsertDoc(Task, { title: taskSpec.title, assignedTo: taskSpec.assignedTo }, taskSpec);
    }

    // 9. Deterministic unread notifications for seeded users
    const notificationSpecs = [
      {
        recipient: rep1._id,
        type: 'lead_assigned',
        message: 'You were assigned lead "Apex Plant-Wide ERP Rollout"',
        entityType: 'lead',
        entityId: leadsByTitle['Apex Plant-Wide ERP Rollout']._id,
      },
      {
        recipient: salesManager._id,
        type: 'high_intent',
        message: 'Deccan Healthcare Systems crossed high-intent threshold (score 70+)',
        entityType: 'company',
        entityId: companiesByName['Deccan Healthcare Systems']._id,
      },
      {
        recipient: rep2._id,
        type: 'lead_assigned',
        message: 'You were assigned lead "Deccan Hospital Inventory ERP"',
        entityType: 'lead',
        entityId: leadsByTitle['Deccan Hospital Inventory ERP']._id,
      },
      {
        recipient: marketing._id,
        type: 'campaign_target_reached',
        message: 'Campaign "Q4 Enterprise ERP Rollout" reached 67% of enquiry target',
        entityType: 'campaign',
        entityId: campaignsByTag['q4-enterprise-erp']._id,
      },
    ];

    for (const notif of notificationSpecs) {
      await upsertDoc(
        Notification,
        {
          recipient: notif.recipient,
          type: notif.type,
          entityId: notif.entityId,
        },
        { ...notif, isRead: false }
      );
    }

    const counts = {
      users: await User.countDocuments(),
      teams: await Team.countDocuments(),
      companies: await Company.countDocuments(),
      contacts: await Contact.countDocuments(),
      campaigns: await Campaign.countDocuments(),
      activities: await Activity.countDocuments(),
      leads: await Lead.countDocuments(),
      notes: await Note.countDocuments(),
      tasks: await Task.countDocuments(),
      notifications: await Notification.countDocuments(),
    };

    console.log(
      `Seed complete (admin=${admin.email}): ${Object.entries(counts)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')}`
    );
  } finally {
    await mongoose.disconnect();
  }
};

seedDatabase({ reset: process.argv.includes('--reset') }).catch((err) => {
  console.error(`Failed to seed database: ${err.message}`);
  process.exit(1);
});
