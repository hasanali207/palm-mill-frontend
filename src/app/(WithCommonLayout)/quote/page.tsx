import QuoteRequestForm from "@/components/Website/QuoteRequestForm";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TutorLink | About",
  description: "TutorLink helps you to find Best tutors",
};

const AboutPage = () => {
  return (
    <div className="">
      <QuoteRequestForm />
    </div>
  );
};

export default AboutPage;
