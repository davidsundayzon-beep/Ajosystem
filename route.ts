import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";

const schema = z.object({
  customerId: z.string(),
  cycleLabel: z.string().min(1),
  amountDue: z.number().positive(),
  dueDate: z.string(), // ISO date
});

// Agent opens a new "please pay" cycle for a customer, and immediately notifies them.
// This replaces the daily door-to-door visit: the agent just does this from the dashboard.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "AGENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customer = await prisma.customer.findFirst({
    where: { id: parsed.data.customerId, agentId: session.user.id },
  });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const contribution = await prisma.contribution.create({
    data: {
      customerId: customer.id,
      cycleLabel: parsed.data.cycleLabel,
      amountDue: parsed.data.amountDue,
      dueDate: new Date(parsed.data.dueDate),
    },
  });

  if (customer.userId) {
    await notify(
      customer.userId,
      "Payment due",
      `Your ${parsed.data.cycleLabel} contribution of ₦${parsed.data.amountDue.toLocaleString()} is due. Please make your transfer and confirm in the app.`,
      customer.phone
    );
  }

  return NextResponse.json(contribution, { status: 201 });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (session.user.role === "AGENT") {
    const contributions = await prisma.contribution.findMany({
      where: { customer: { agentId: session.user.id } },
      include: { customer: true, submission: true },
      orderBy: { dueDate: "desc" },
    });
    return NextResponse.json(contributions);
  }

  // CUSTOMER: only their own
  const customer = await prisma.customer.findUnique({ where: { userId: session.user.id } });
  if (!customer) return NextResponse.json([]);

  const contributions = await prisma.contribution.findMany({
    where: { customerId: customer.id },
    include: { submission: true },
    orderBy: { dueDate: "desc" },
  });
  return NextResponse.json(contributions);
}
