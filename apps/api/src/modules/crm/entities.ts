import type { EntityDef } from '../../core/entity.js';

export const DEAL_STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;

/** Default win probability per stage (used when the stage changes and no probability is supplied). */
export const STAGE_PROBABILITY: Record<(typeof DEAL_STAGES)[number], number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export const deals: EntityDef = {
  key: 'deals',
  table: 'crm_deals',
  module: 'crm',
  label: 'Deals',
  singular: 'Deal',
  labelSql: 'title',
  searchable: ['title', 'contact_name', 'company_name', 'email'],
  dateField: 'expected_close',
  fields: [
    { name: 'title', label: 'Title', type: 'string', required: true, list: true },
    { name: 'company_name', label: 'Company', type: 'string', list: true },
    { name: 'contact_name', label: 'Contact', type: 'string', list: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'string' },
    { name: 'customer_id', label: 'Linked customer', type: 'ref', ref: 'customers' },
    { name: 'stage', label: 'Stage', type: 'enum', options: DEAL_STAGES, default: 'new', list: true },
    { name: 'source', label: 'Source', type: 'enum', options: ['website', 'referral', 'campaign', 'cold_call', 'event', 'partner', 'other'], list: true },
    { name: 'value', label: 'Value', type: 'money', default: 0, min: 0, list: true },
    { name: 'probability', label: 'Probability %', type: 'integer', min: 0, max: 100, list: true },
    { name: 'expected_close', label: 'Expected close', type: 'date', list: true },
    { name: 'owner_id', label: 'Owner', type: 'ref', ref: 'users', list: true },
    { name: 'notes', label: 'Notes', type: 'text' },
  ],
  beforeSave(data) {
    if (data.stage && (data.probability === undefined || data.probability === null)) {
      data.probability = STAGE_PROBABILITY[data.stage as keyof typeof STAGE_PROBABILITY];
    }
    return data;
  },
};

export const activities: EntityDef = {
  key: 'activities',
  table: 'crm_activities',
  module: 'crm',
  label: 'Activities',
  singular: 'Activity',
  labelSql: 'subject',
  searchable: ['subject'],
  dateField: 'due_date',
  defaultSort: 'due_date asc',
  fields: [
    { name: 'subject', label: 'Subject', type: 'string', required: true, list: true },
    { name: 'type', label: 'Type', type: 'enum', options: ['call', 'email', 'meeting', 'task', 'note'], required: true, list: true },
    { name: 'deal_id', label: 'Deal', type: 'ref', ref: 'deals', list: true },
    { name: 'due_date', label: 'Due date', type: 'date', list: true },
    { name: 'owner_id', label: 'Owner', type: 'ref', ref: 'users', list: true },
    { name: 'done', label: 'Done', type: 'boolean', default: false, list: true },
  ],
};
