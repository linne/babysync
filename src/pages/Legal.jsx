import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link } from "react-router-dom";
import { ArrowLeft, Baby } from "lucide-react";

export default function LegalPage() {
  const [searchParams] = useSearchParams();
  const section = searchParams.get("section") || "terms";

  return (
    <div className="min-h-screen bg-[#FFF8F0]">
      <nav className="bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </Link>
          <div className="flex items-center gap-2 ml-auto">
            <div className="w-8 h-8 bg-[#8FAE8B] rounded-lg flex items-center justify-center">
              <Baby className="w-5 h-5 text-white" />
            </div>
            <span className="font-semibold text-gray-900">Tend</span>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="flex gap-4 mb-8 border-b border-gray-200">
          <Link
            to="/legal?section=terms"
            className={`pb-3 px-2 font-medium ${section === "terms" ? "text-[#8FAE8B] border-b-2 border-[#8FAE8B]" : "text-gray-500"}`}
          >
            Using Tend
          </Link>
          <Link
            to="/legal?section=privacy"
            className={`pb-3 px-2 font-medium ${section === "privacy" ? "text-[#8FAE8B] border-b-2 border-[#8FAE8B]" : "text-gray-500"}`}
          >
            Data use
          </Link>
        </div>

        {section === "terms" ? <TermsContent /> : <PrivacyContent />}
      </main>
    </div>
  );
}

function TermsContent() {
  return (
    <div className="max-w-2xl space-y-4 text-gray-700">
      <h1 className="text-3xl font-bold text-gray-900">Using Tend</h1>
      <p>
        Tend helps adult caregivers coordinate household tasks. Use an
        individual account, invite only people you trust and keep your calendar
        link private.
      </p>
      <p>
        Templates are editable planning examples. Weekly summaries count entries
        in the log. Tend cannot monitor a child, verify an activity or provide
        medical or emergency alerts.
      </p>
      <p>
        Review the{" "}
        <Link className="underline" to="/legal?section=privacy">
          data use notice
        </Link>{" "}
        before entering personal details. In the local demo, use fictional data
        only.
      </p>
    </div>
  );
}

function PrivacyContent() {
  const { data: service } = useQuery({
    queryKey: ["service"],
    queryFn: async () => {
      const res = await fetch("/api/service");
      if (!res.ok) throw new Error("Unable to load service details");
      return res.json();
    },
  });
  return (
    <div className="max-w-2xl space-y-4 text-gray-700">
      <h1 className="text-3xl font-bold text-gray-900">
        Tend privacy and data use
      </h1>
      {service?.operator && service?.support ? (
        <p>
          Operated by {service.operator}. Contact{" "}
          <a className="underline" href={"mailto:" + service.support}>
            {service.support}
          </a>{" "}
          for help with access, records or deletion.
        </p>
      ) : (
        <p role="status" className="rounded-lg bg-amber-50 p-4">
          Use fictional information only. This copy has no published operator
          contact.
        </p>
      )}
      <h2 className="font-semibold">What is stored</h2>
      <p>
        The operator stores your name, email, a password hash, membership
        details, optional child profile, schedules, notes, comments and account
        activity in PostgreSQL. These records support sign-in, shared planning,
        activity summaries and in-app notifications.
      </p>
      <p>
        The web app stores a session cookie, preferences and running timers on
        the device. The native app stores a sign-in token in device secure
        storage. Browser sessions last up to seven days and mobile sessions up
        to 30 days. Sign out on shared devices.
      </p>
      <h2 className="font-semibold">Who can see shared information</h2>
      <p>
        Household members, including guests, can see shared activity and profile
        information. Household managers can also see member email addresses.
        Anyone with a calendar link can read event titles and times. Generate a
        new link in Settings to revoke the old one. Previously downloaded copies
        may remain.
      </p>
      {service?.mail && (
        <p>
          Resend processes email addresses and messages for sign-in
          verification, household invitations, password recovery and email
          changes.
        </p>
      )}
      {service?.photos && (
        <p>
          Photos you choose to upload go to a private Supabase bucket. The app
          uses temporary viewing links valid for up to 30 minutes. Do not share
          those links.
        </p>
      )}
      <h2 className="font-semibold">Your choices</h2>
      <p>
        You can change notification preferences, download a JSON copy of your
        records, or leave a household in Settings. Leaving ends access to shared
        records. It keeps shared activities available to the remaining members.
      </p>
      <p>
        <Link className="underline" to="/delete-account">
          Delete your account
        </Link>{" "}
        to remove your profile, comments, personal templates, memberships and
        households you own. This also removes those households for other
        members. Activities shared into other households remain without your
        account link. Text others entered may still identify you. Stored photo
        cleanup runs separately and retries if the provider is unavailable.
      </p>
      <p>
        {service?.demo
          ? "This demo uses a disposable database. Closing the server ends the demo."
          : service?.retention ||
            "Retention and backup details have not been published for this installation."}
      </p>
    </div>
  );
}
