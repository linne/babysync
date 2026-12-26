import React from "react";
import {
  Baby,
  Calendar,
  Users,
  Clock,
  ChevronRight,
  Heart,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFF8F0] via-white to-[#F5E6D8]">
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-[#8FAE8B] rounded-xl flex items-center justify-center">
              <Baby className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-semibold text-gray-900">Tend</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/login"
              className="text-gray-600 hover:text-gray-900 font-medium transition-colors"
            >
              Sign In
            </a>
            <a
              href="/register"
              className="inline-flex items-center justify-center bg-[#8FAE8B] hover:bg-[#7A9A76] text-white px-6 py-2 rounded-md font-medium transition-colors"
            >
              Get Started
            </a>
          </div>
        </div>
      </nav>

      <main className="pt-24">
        <section className="max-w-6xl mx-auto px-4 py-16 lg:py-24">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 leading-tight">
                Share the load, <br />
                <span className="text-[#8FAE8B]">enjoy the journey</span>
              </h1>
              <p className="text-lg text-gray-600 leading-relaxed">
                Plan the day together, track feeds and naps, and leave the next
                caregiver a record of what happened.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href="/register"
                  className="inline-flex items-center justify-center bg-[#8FAE8B] hover:bg-[#7A9A76] text-white px-8 py-4 text-lg rounded-md font-medium transition-colors w-full sm:w-auto"
                >
                  Create an account
                  <ChevronRight className="w-5 h-5 ml-2" />
                </a>
              </div>
              <div className="flex items-center gap-6 text-sm text-gray-500">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#E8A598]" />
                  <span>Shared routines</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#8EB8D4]" />
                  <span>Caregiver handoffs</span>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="bg-white rounded-3xl shadow-2xl p-6 transform rotate-2 hover:rotate-0 transition-transform duration-500">
                <div className="bg-[#FFF8F0] rounded-2xl p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-gray-900">
                      Example schedule
                    </h3>
                    <span className="text-sm text-gray-500">February 3</span>
                  </div>
                  <div className="space-y-3">
                    {[
                      {
                        time: "7:00 AM",
                        task: "Morning Feed",
                        emoji: "🍼",
                        parent: "Mom",
                      },
                      {
                        time: "9:00 AM",
                        task: "Tummy Time",
                        emoji: "👶",
                        parent: "Dad",
                      },
                      {
                        time: "10:30 AM",
                        task: "Nap Time",
                        emoji: "😴",
                        parent: "Mom",
                      },
                      {
                        time: "12:00 PM",
                        task: "Lunch Feed",
                        emoji: "🥣",
                        parent: "Dad",
                      },
                    ].map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 bg-white rounded-xl"
                      >
                        <span className="text-2xl">{item.emoji}</span>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">
                            {item.task}
                          </p>
                          <p className="text-sm text-gray-500">{item.time}</p>
                        </div>
                        <span
                          className={`text-xs px-2 py-1 rounded-full ${
                            item.parent === "Mom"
                              ? "bg-[#E8A598]/20 text-[#E8A598]"
                              : "bg-[#8EB8D4]/20 text-[#8EB8D4]"
                          }`}
                        >
                          {item.parent}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white py-16 lg:py-24">
          <div className="max-w-6xl mx-auto px-4">
            <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
              A shared plan for the day
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: Calendar,
                  title: "Daily schedule",
                  description:
                    "Try a sample routine or create a daily schedule of your own.",
                  color: "bg-[#8FAE8B]",
                },
                {
                  icon: Users,
                  title: "Fair Balance",
                  description:
                    "Compare how much time each caregiver has on the schedule.",
                  color: "bg-[#8EB8D4]",
                },
                {
                  icon: Clock,
                  title: "Activity Logging",
                  description:
                    "Track feeds, sleeps, diapers, and more. See recent entries in the shared log.",
                  color: "bg-[#E8A598]",
                },
              ].map((feature, i) => (
                <div
                  key={i}
                  className="p-6 rounded-2xl bg-[#FFF8F0] hover:shadow-lg transition-shadow"
                >
                  <div
                    className={`w-12 h-12 ${feature.color} rounded-xl flex items-center justify-center mb-4`}
                  >
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 lg:py-24">
          <div className="max-w-3xl mx-auto px-4 text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-6">
              Plan your first handoff
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Start with one day. Add a task, assign it and leave a note for the
              next shift.
            </p>
            <a
              href="/register"
              className="inline-flex items-center justify-center bg-[#8FAE8B] hover:bg-[#7A9A76] text-white px-12 py-4 text-lg rounded-md font-medium transition-colors"
            >
              Create an account
              <ChevronRight className="w-5 h-5 ml-2" />
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-gray-50 border-t border-gray-100 py-8">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-gray-500 text-sm">
              &copy; {new Date().getFullYear()} Tend.{" "}
            </p>
            <div className="flex flex-wrap gap-6 text-sm">
              <a
                href="/delete-account"
                className="text-gray-500 hover:text-gray-700"
              >
                Account deletion
              </a>
              <a
                href="/legal?section=terms"
                className="text-gray-500 hover:text-gray-700"
              >
                Using Tend
              </a>
              <a
                href="/legal?section=privacy"
                className="text-gray-500 hover:text-gray-700"
              >
                Data use
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
