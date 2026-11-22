import type { Metadata } from "next";
import { ReviewForm } from "./ReviewForm";

const TITLE = "AI design review";
const DESCRIPTION =
  "Paste a UI component and get a review for the things a linter can't catch: generic AI hero copy, three-card feature grids, default spinners and more.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/review" },
  openGraph: { type: "website", url: "/review", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};

export default function ReviewPage() {
  return (
    <main className="shell">
      <header className="tool-header">
        <p className="kicker">Review</p>
        <h1>Does your UI still look AI-generated?</h1>
        <p className="sub">{DESCRIPTION}</p>
      </header>
      <ReviewForm />
    </main>
  );
}
