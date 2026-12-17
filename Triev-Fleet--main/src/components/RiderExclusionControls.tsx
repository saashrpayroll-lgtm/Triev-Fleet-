import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/config/supabase';
import { invalidateDbCache } from '@/utils/dbUtils';

const fields = [
    ['is_stolen', 'Stolen / Theft Vehicle'],
    ['is_company_tagged', 'Company Tagged (Blinkit/Zomato)'],
] as const;
type Field = typeof fields[number][0];
export type RiderFlags = Record<Field, boolean>;
const columns = 'id,is_stolen,is_company_tagged';

interface Props {
    riderId: string;
    onSaved: (id: string, flags: RiderFlags) => void;
}

function flagsFrom(row: Record<Field, boolean | null>): RiderFlags {
    return { is_stolen: row.is_stolen === true, is_company_tagged: row.is_company_tagged === true };
}

export default function RiderExclusionControls({ riderId, onSaved }: Props) {
    const [flags, setFlags] = useState<RiderFlags | null>(null);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    // Some callers only have a summary row. Never infer unchecked from missing columns.
    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const { data, error } = await supabase.from('riders').select(columns).eq('id', riderId).single();
                if (error || data?.id !== riderId) throw error ?? new Error('Rider unavailable');
                if (active) setFlags(flagsFrom(data));
            } catch {
                if (active) setFailed(true);
            }
        }
        void load();
        return () => { active = false; };
    }, [riderId, attempt]);

    async function change(field: Field, checked: boolean) {
        if (!flags || saving) return;
        setSaving(true);
        setFlags({ ...flags, [field]: checked });
        let saved: RiderFlags;
        try {
            const { data, error } = await supabase.from('riders')
                .update({ [field]: checked }).eq('id', riderId).select(columns).single();
            if (error || data?.id !== riderId || data[field] !== checked) {
                throw error ?? new Error('Rider update was not confirmed');
            }
            saved = flagsFrom(data);
        } catch {
            setFlags(flags);
            toast.error('Could not confirm the rider flag. Check your access and try again.');
            return;
        } finally {
            setSaving(false);
        }
        invalidateDbCache('riders');
        setFlags(saved);
        toast.success(`${field === 'is_stolen' ? 'Stolen vehicle' : 'Company tagged'} flag ${checked ? 'enabled' : 'disabled'}`);
        onSaved(riderId, saved);
    }

    if (failed) return <p role="alert" className="text-xs">
        Could not load rider flags.{' '}
        <button type="button" className="underline" onClick={() => {
            setFailed(false);
            setAttempt(n => n + 1);
        }}>Retry</button>
    </p>;
    if (!flags) return <p role="status" className="text-xs">Loading rider flags…</p>;

    return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-busy={saving}>
        {fields.map(([field, label]) => (
            <label key={field} className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer text-xs font-medium ${flags[field] ? 'bg-purple-500/10 border-purple-500' : 'bg-accent/30 border-border/40'}`}>
                {label}
                <input type="checkbox" className="w-4 h-4 accent-purple-600 cursor-pointer"
                    checked={flags[field]} disabled={saving}
                    onChange={event => void change(field, event.target.checked)} />
            </label>
        ))}
    </div>;
}
