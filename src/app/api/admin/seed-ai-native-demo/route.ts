import { prisma } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { requirePlatformAdminRoute } from '@/lib/admin-guard';
import { runKnowledgePass } from '@/lib/ai-native/knowledge-status';
import { ExpenseCategory } from '@prisma/client';

// One-off: seeds realistic Reforma X (ai-native) activity into a single
// named account's workspace — three matters covering the info /
// stale_matter / no_invoice + stale_ledger gap categories, a run-history
// timeline across the agent suite, and a pending client-update draft that
// feeds the confirm_update gap. Delete this route once it's been run.
export const dynamic = 'force-dynamic';

const EMAIL = 'dhaveedace@gmail.com';
const SEED_TAG = 'ai-native:seed-2026-11-27';

const days = (n: number) => new Date(Date.now() - n * 24 * 3600_000);
const future = (n: number) => new Date(Date.now() + n * 24 * 3600_000);

async function nextBriefNumber(workspaceId: string, slugUpper: string) {
    let seq = (await prisma.brief.count({ where: { workspaceId } })) + 1;
    for (let i = 0; i < 20; i++) {
        const candidate = `${slugUpper}-${String(seq).padStart(3, '0')}`;
        const exists = await prisma.brief.findUnique({ where: { briefNumber: candidate } });
        if (!exists) return candidate;
        seq++;
    }
    throw new Error('Could not find a free brief number');
}

export async function GET(req: NextRequest) {
    const guardResponse = await requirePlatformAdminRoute(req);
    if (guardResponse) return guardResponse;

    try {
        const user = await prisma.user.findFirst({
            where: { email: { equals: EMAIL, mode: 'insensitive' } },
            include: { workspaces: { include: { workspace: true } } },
        });
        if (!user) {
            return NextResponse.json({ error: `No user found for ${EMAIL}` }, { status: 404 });
        }
        if (user.workspaces.length === 0) {
            return NextResponse.json({ error: `${EMAIL} has no workspace membership` }, { status: 409 });
        }
        const workspace = user.workspaces[0].workspace;
        const workspaceId = workspace.id;
        const slugUpper = (workspace.firmCode || workspace.slug || 'MATTER').toUpperCase();

        const clientAdeyemi = await prisma.client.upsert({
            where: { email: 'contact@adeyemiholdings-demo.ng' },
            update: {},
            create: {
                name: 'Adeyemi Holdings Ltd', email: 'contact@adeyemiholdings-demo.ng', phone: '+234 802 310 4471',
                company: 'Adeyemi Holdings Ltd', industry: 'Real Estate', workspaceId,
            },
        });
        const clientOkonkwo = await prisma.client.upsert({
            where: { email: 'estate.okonkwo-demo@family-trust.ng' },
            update: {},
            create: {
                name: 'Chief Emeka Okonkwo (Estate)', email: 'estate.okonkwo-demo@family-trust.ng', phone: '+234 806 221 9903',
                company: 'Okonkwo Family Trust', industry: 'Private Client', workspaceId,
            },
        });
        const clientBriggs = await prisma.client.upsert({
            where: { email: 'ops@briggsmaritime-demo.ng' },
            update: {},
            create: {
                name: 'Briggs Maritime Services Ltd', email: 'ops@briggsmaritime-demo.ng', phone: '+234 703 554 1182',
                company: 'Briggs Maritime Services Ltd', industry: 'Shipping & Logistics', workspaceId,
            },
        });

        const matterAdeyemi = await prisma.matter.create({
            data: {
                name: 'Adeyemi Holdings Ltd v. Lagos State Lands Bureau', clientId: clientAdeyemi.id, workspaceId,
                court: 'High Court of Lagos State', status: 'active', nextCourtDate: future(11),
                lastActivityAt: new Date(), lawyerInChargeId: user.id,
            },
        });
        const matterOkonkwo = await prisma.matter.create({
            data: {
                name: 'Estate of Chief Emeka Okonkwo — Administration', clientId: clientOkonkwo.id, workspaceId,
                status: 'active', nextCourtDate: future(49), lastActivityAt: days(78), lawyerInChargeId: user.id,
            },
        });
        const matterBriggs = await prisma.matter.create({
            data: {
                name: 'Briggs Maritime Services Ltd — Charter Dispute', clientId: clientBriggs.id, workspaceId,
                court: 'Federal High Court, Lagos', status: 'active', nextCourtDate: null,
                lastActivityAt: days(48), lawyerInChargeId: user.id,
            },
        });

        const briefAdeyemi = await prisma.brief.create({
            data: {
                briefNumber: await nextBriefNumber(workspaceId, slugUpper), name: matterAdeyemi.name,
                category: 'Litigation', status: 'active', workspaceId, matterId: matterAdeyemi.id,
                lawyerId: user.id, lawyerInChargeId: user.id,
            },
        });
        const briefOkonkwo = await prisma.brief.create({
            data: {
                briefNumber: await nextBriefNumber(workspaceId, slugUpper), name: matterOkonkwo.name,
                category: 'Private Client', status: 'active', workspaceId, matterId: matterOkonkwo.id,
                lawyerId: user.id, lawyerInChargeId: user.id,
            },
        });
        const briefBriggs = await prisma.brief.create({
            data: {
                briefNumber: await nextBriefNumber(workspaceId, slugUpper), name: matterBriggs.name,
                category: 'Litigation', status: 'active', workspaceId, matterId: matterBriggs.id,
                lawyerId: user.id, lawyerInChargeId: user.id,
            },
        });

        const calAdeyemi = await prisma.calendarEntry.create({
            data: {
                matterId: matterAdeyemi.id, briefId: briefAdeyemi.id, date: days(7), title: 'Hearing — adjourned',
                type: 'COURT', court: 'High Court of Lagos State', adjournedTo: future(11),
                adjournedFor: 'continuation of hearing', outcome: "Adjourned at defence counsel's request.",
            },
        });
        await prisma.calendarEntry.create({
            data: {
                matterId: matterOkonkwo.id, briefId: briefOkonkwo.id, date: days(78), title: 'Probate filing acknowledged',
                type: 'MEETING', outcome: 'Acknowledgement received from the Probate Registry.',
            },
        });

        const draftAdeyemi = await prisma.clientUpdateDraft.create({
            data: {
                workspaceId, matterId: matterAdeyemi.id, calendarEntryId: calAdeyemi.id,
                draftText: `Dear Sir,\n\nFurther to the hearing on ${calAdeyemi.date.toLocaleDateString('en-GB', { dateStyle: 'long' })}, we write to update you that the matter was adjourned at the instance of defence counsel, for continuation of hearing. The next date fixed is ${future(11).toLocaleDateString('en-GB', { dateStyle: 'long' })}.\n\nWe will keep you informed of further developments.\n\nKind regards.`,
                status: 'pending', createdAt: days(2),
            },
        });

        const expenseRows: { description: string; amount: number; category: ExpenseCategory }[] = [
            { description: 'Filing fee — originating motion', amount: 45000, category: ExpenseCategory.COURT_LITIGATION },
            { description: 'Process server — Briggs Maritime matter', amount: 8000, category: ExpenseCategory.COURT_LITIGATION },
            { description: 'Transport to Federal High Court', amount: 6500, category: ExpenseCategory.VEHICLE_LOGISTICS },
        ];
        for (const e of expenseRows) {
            await prisma.expense.create({
                data: {
                    workspaceId, matterId: matterBriggs.id, amount: e.amount, description: e.description,
                    category: e.category, reference: SEED_TAG, date: days(48),
                },
            });
        }

        const runs: { agent: string; briefId: string; reason: string; input: string; kind: string; payload: unknown; createdAt: Date }[] = [
            {
                agent: 'proofread', briefId: briefAdeyemi.id, reason: 'Proofread before filing',
                input: 'Please check this motion for adjournment before it goes to the registry.',
                kind: 'text',
                payload: { text: 'Checked against the court\'s filing style — two typographical corrections made ("Defandant" → "Defendant", missing full stop after the prayer) and the case number format aligned to the registry\'s current convention. No substantive changes.' },
                createdAt: days(6),
            },
            {
                agent: 'standard_document', briefId: briefBriggs.id, reason: 'CTC application',
                input: 'CTC application for the ruling of 14 October in the Briggs Maritime matter.',
                kind: 'text',
                payload: { text: 'Application for Certified True Copy drafted, addressed to the Deputy Chief Registrar, Federal High Court, Lagos, citing the ruling delivered 14 October — ready for signature and filing.' },
                createdAt: days(5),
            },
            {
                agent: 'document_capture', briefId: briefAdeyemi.id, reason: 'Filed to the brief',
                input: 'Order of court dated last week extending time to file the defence.',
                kind: 'document',
                payload: { briefName: briefAdeyemi.name, name: 'Order extending time to file defence', docType: 'Order' },
                createdAt: days(4),
            },
            {
                agent: 'brief_status', briefId: briefOkonkwo.id, reason: 'Status check',
                input: "What's the status of this brief? What happened last?",
                kind: 'text',
                payload: { text: "Last real activity was the Probate Registry's acknowledgement of the filing, over two months ago. No hearing, correspondence, or document has landed since — worth a check-in with the Registry before the next date approaches." },
                createdAt: days(3),
            },
            {
                agent: 'ledger', briefId: briefBriggs.id, reason: 'End-of-day expenses',
                input: 'Filing fee 45000, process server 8000, transport to court 6500',
                kind: 'ledger',
                payload: { items: expenseRows.map(e => ({ desc: e.description, cat: e.category, amt: e.amount })), total: expenseRows.reduce((s, e) => s + e.amount, 0) },
                createdAt: days(48),
            },
            {
                agent: 'first_draft', briefId: briefAdeyemi.id, reason: 'Client update',
                input: "Draft a client update on today's adjournment.",
                kind: 'draft',
                payload: { draftId: draftAdeyemi.id, title: 'Client update — Adeyemi Holdings Ltd' },
                createdAt: days(2),
            },
        ];
        for (const r of runs) {
            await prisma.juniorRun.create({
                data: {
                    workspaceId, userId: user.id, briefId: r.briefId, agent: r.agent, reason: r.reason,
                    input: r.input, kind: r.kind, payload: r.payload as never, createdAt: r.createdAt,
                },
            });
        }

        const pass = await runKnowledgePass(workspaceId);

        return NextResponse.json({
            message: 'Seeding completed',
            user: { id: user.id, email: user.email },
            workspace: { id: workspace.id, name: workspace.name },
            briefsCreated: [briefAdeyemi.briefNumber, briefOkonkwo.briefNumber, briefBriggs.briefNumber],
            draftId: draftAdeyemi.id,
            knowledgePass: pass,
            openUrl: 'https://www.reforma.ng/ai-native',
        });
    } catch (error: unknown) {
        return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
    }
}
