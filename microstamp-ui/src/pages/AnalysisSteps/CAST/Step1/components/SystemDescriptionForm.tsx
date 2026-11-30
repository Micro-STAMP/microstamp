import { useState, useEffect } from 'react';
import { BiSave } from 'react-icons/bi';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getByAnalysisId, createSystemDescription, updateSystemDescription } from '@http/CAST/Step1/SystemDescription';
import { getAnalysis } from '@http/Analyses';
import CastSection from '@components/CastSection';
import CastTextarea from '@components/CastTextarea';
import styles from '../CastStepOne.module.css';

interface Props { analysisId: string; }

export default function SystemDescriptionForm({ analysisId }: Props) {
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: ['system-description', analysisId],
        queryFn: () => getByAnalysisId(analysisId)
    });
    const currentSD = data?.[0];

    const { data: analysis } = useQuery({
        queryKey: ['analysis-display', analysisId],
        queryFn: () => getAnalysis(analysisId)
    });

    const [form, setForm] = useState({ description: '', analysisBoundary: '', generalDescription: '' });

    useEffect(() => {
        if (currentSD) {
            setForm({
                description: currentSD.description,
                analysisBoundary: currentSD.analysisBoundary || '',
                generalDescription: currentSD.generalDescription || ''
            });
        } else if (analysis && !isLoading) {
            setForm(prev => ({
                ...prev,
                analysisBoundary: prev.analysisBoundary || analysis.name,
                generalDescription: prev.generalDescription || analysis.description.replace(/^\[CAST\] /, '')
            }));
        }
    }, [currentSD, analysis, isLoading]);

    const { mutateAsync: save, isPending } = useMutation({
        mutationFn: async () => {
            if (currentSD) {
                return await updateSystemDescription(currentSD.id, {
                    description: form.description, analysisBoundary: form.analysisBoundary, generalDescription: form.generalDescription
                });
            } else {
                return await createSystemDescription({
                    description: form.description, analysisBoundary: form.analysisBoundary, generalDescription: form.generalDescription, analysisId
                });
            }
        },
        onSuccess: () => {
            toast.success("System Description saved successfully!");
            queryClient.invalidateQueries({ queryKey: ['system-description', analysisId] });
        },
        onError: (err: any) => toast.error(err.message || "Error saving System Description.")
    });

    return (
        <CastSection title="System & System Boundary" tooltipInfo="Describe the components and boundaries." hideAddButton={true}>
            {isLoading ? (
                <div style={{ color: 'var(--color-muted-text)', fontSize: '14px', padding: '10px' }}>Loading data...</div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <label className={styles.inputLabel}>System Name</label>
                        <input type="text" placeholder="E.g., Immunosuppressive Therapy Management System" className={styles.inputField} value={form.analysisBoundary} onChange={e => setForm({ ...form, analysisBoundary: e.target.value })} style={{ marginBottom: 0 }} />
                    </div>
                    <div>
                        <label className={styles.inputLabel}>System Description</label>
                        <CastTextarea rows={3} placeholder="What is the system's purpose and how does it normally operate?" className={styles.inputField} value={form.generalDescription} onChange={e => setForm({ ...form, generalDescription: e.target.value })} style={{ marginBottom: 0 }} />
                    </div>
                    <div>
                        <label className={styles.inputLabel}>System Boundary *</label>
                        <CastTextarea rows={4} placeholder="Which teams, sectors, and systems are inside/outside the scope? (e.g., ICU, Pharmacy, EHR)" className={styles.inputField} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} style={{ marginBottom: 0 }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button onClick={() => save()} disabled={isPending || !form.description.trim()} className={styles.btnSaveForm} title={!form.description.trim() ? 'The System Boundary is required.' : undefined}>
                            <BiSave size={18} /> {isPending ? 'Saving...' : 'Save Description'}
                        </button>
                    </div>
                </div>
            )}
        </CastSection>
    );
}