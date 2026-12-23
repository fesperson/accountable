import { Page, BandTitle } from "@/components/Band";
import { NotFound } from "@/components/States";

export function NotFoundPage() {
  return (
    <Page
      title="Not found"
      band={
        <div className="pt-1 pb-8">
          <BandTitle>Not found</BandTitle>
        </div>
      }
    >
      <NotFound what="page" back="/" backLabel="Go to the dashboard" />
    </Page>
  );
}
