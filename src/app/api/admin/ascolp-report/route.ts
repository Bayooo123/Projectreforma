import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePlatformAdminRoute } from '@/lib/admin-guard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    const guardResponse = await requirePlatformAdminRoute(req);
    if (guardResponse) return guardResponse;

    try {
        const workspace = await prisma.workspace.findFirst({
            where: { name: { contains: 'ASCOLP', mode: 'insensitive' } },
            select: { id: true, name: true }
        });

        if (!workspace) {
            return NextResponse.json({ error: 'No workspace matching "ASCOLP" was found' }, { status: 404 });
        }

        const [clients, matters] = await Promise.all([
            prisma.client.findMany({
                where: { workspaceId: workspace.id, deletedAt: null },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    company: true,
                    status: true,
                    createdAt: true,
                    _count: { select: { matters: true } }
                },
                orderBy: { name: 'asc' }
            }),
            prisma.matter.findMany({
                where: { workspaceId: workspace.id, deletedAt: null },
                select: {
                    id: true,
                    caseNumber: true,
                    name: true,
                    status: true,
                    court: true,
                    nextCourtDate: true,
                    createdAt: true,
                    client: { select: { name: true } },
                    clientNameRaw: true
                },
                orderBy: { name: 'asc' }
            })
        ]);

        return NextResponse.json({
            workspace: workspace.name,
            totals: {
                clients: clients.length,
                cases: matters.length
            },
            clients: clients.map(c => ({
                id: c.id,
                name: c.name,
                email: c.email,
                phone: c.phone,
                company: c.company,
                status: c.status,
                caseCount: c._count.matters,
                createdAt: c.createdAt
            })),
            cases: matters.map(m => ({
                id: m.id,
                caseNumber: m.caseNumber,
                name: m.name,
                client: m.client?.name ?? m.clientNameRaw ?? null,
                status: m.status,
                court: m.court,
                nextCourtDate: m.nextCourtDate,
                createdAt: m.createdAt
            }))
        });

    } catch (error: any) {
        return NextResponse.json({ error: error.message, stack: error.stack }, { status: 500 });
    }
}
