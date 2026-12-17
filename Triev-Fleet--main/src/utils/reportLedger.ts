import { supabase } from '@/config/supabase';

import { collectionTypes } from './reportUtils';

type LedgerReport = 'revenue' | 'clients' | 'payments' | 'daily';
const fields = {
    revenue: 'amount,mode,transaction_type,transaction_date,created_at',
    clients: 'amount,mode,transaction_type,transaction_date,created_at',
    payments: 'rider_id',
    daily: 'amount,created_at',
};

export async function reportLedger(report: LedgerReport, start: Date, end: Date, tlIds?: string[]) {
    if (tlIds?.length === 0) return [];
    const rows = [];
    const pageSize = 1000;
    const collectionsOnly = report === 'payments' || report === 'daily';
    const relation = report === 'clients' ? 'client_name' : 'team_leader_id';
    const columns = fields[report] + (tlIds || report === 'clients' || report === 'daily'
        ? `,rider:riders${tlIds ? '!inner' : ''}(${relation})` : '');
    const from = start.toISOString();
    const to = end.toISOString();
    for (;;) {
        let query = supabase.from('wallet_ledger')
            .select(columns)
            .in('transaction_type', collectionsOnly ? collectionTypes : [...collectionTypes, 'SYSTEM_RENT_CHARGE']);
        if (tlIds) query = query.in('rider.team_leader_id', tlIds);
        if (collectionsOnly) {
            query = query.eq('mode', 'ADD').gte('created_at', from).lte('created_at', to);
        } else {
            // Backdated imports use transaction_date, just like the report calculation.
            query = query.or(`and(transaction_date.gte.${from},transaction_date.lte.${to}),and(transaction_date.is.null,created_at.gte.${from},created_at.lte.${to})`);
        }
        const { data, error } = await query.order('created_at').order('id')
            .range(rows.length, rows.length + pageSize - 1);
        if (error) throw error;
        if (!data.length) break;
        rows.push(...data);
        if (data.length < pageSize) break;
    }
    return rows;
}
