import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { NewsList } from "@/features/news/news";
import { RELEASES } from "@/features/news/releases";
import { requireUser } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Novedades" };

export default async function Novedades() {
  await requireUser();
  return (
    <>
      <PageHeader title="Novedades" description="Lo nuevo en cada actualización." />
      <NewsList releases={RELEASES.client} />
    </>
  );
}
