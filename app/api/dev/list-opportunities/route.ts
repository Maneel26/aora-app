import { NextResponse } from "next/server";
import { searchOpportunities } from "@/lib/jobs/job-service";

export async function GET() {
  const { opportunities, failedProviders } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  return NextResponse.json({
    count: opportunities.length,
    failedProviders,
    opportunities: opportunities.map((o) => ({
      id: o.id,
      title: o.title,
      company: o.company,
      location: o.location,
      description: o.description,
    })),
  });
}
