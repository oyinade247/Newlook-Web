import { CohortList } from "@/components/CohortList";
import { OfflineNote } from "@/components/Offline";
import { MyClassesLink } from "@/components/student/MyClassesLink";
import { getCohorts, getPrograms } from "@/lib/api";
import { getT } from "@/lib/i18n/server";
import { emptyPage, safe } from "@/lib/server";
import type { Cohort, Program } from "@/lib/types";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.academy.page.metaTitle };
}

export default async function AcademyPage() {
  const [cohorts, programs, { t }] = await Promise.all([safe(getCohorts, emptyPage<Cohort>()), safe(getPrograms, emptyPage<Program>()), getT()]);
  const approvalProgramIds = programs.data.items.filter((p) => p.requires_approval).map((p) => p.program_id);
  return (
    <div className="mx-auto max-w-4xl px-5 pt-12 md:pt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-display-m md:text-display-l">{t.academy.page.title}</h1>
        <MyClassesLink />
      </div>
      <p className="mt-4 max-w-[52ch] text-lede text-ash">
        {t.academy.page.intro}
      </p>
      <div className="mt-12">
        {cohorts.failed ? <OfflineNote /> : null}
        <CohortList cohorts={cohorts.data.items} approvalProgramIds={approvalProgramIds} />
      </div>
    </div>
  );
}
