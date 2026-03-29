export default function AdminAvailabilityPage() {
  const todayStatus = [
    { name: "Elena Rodriguez", status: "Available", tone: "available" },
    { name: "Jameson Blake", status: "Available", tone: "available" },
    { name: "Sofia Chen", status: "Busy", tone: "busy" },
  ];

  const absences = [
    {
      date: "Nov 14 - Nov 16",
      title: "Mid-term Break (Global)",
      subtitle: "Entire Sophmore Cohort",
      tone: "bg-[#d65e4f]",
    },
    {
      date: "Nov 18, 09:00 AM",
      title: "Research Symposium",
      subtitle: "8 students attending",
      tone: "bg-brand-700",
    },
  ];

  const insights = [
    {
      title: "Strategy Tip",
      body: "Optimal time for cohort-wide announcements is Wednesday at 12:00 PM.",
      symbol: "✣",
    },
    {
      title: "Constraint Alert",
      body: "Heavy exam blocks detected for junior students starting next Monday.",
      symbol: "!",
    },
  ];

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const times = ["08:00", "10:00", "12:00", "14:00", "16:00"];
  const heatmap = [
    ["free", "free", "empty", "free", "mixed", "busy", "busy"],
    ["empty", "free", "empty", "empty", "free", "busy", "busy"],
    ["busy", "busy", "busy", "mixed", "busy", "busy", "busy"],
    ["free", "mixed", "free", "free", "free", "busy", "busy"],
    ["free", "busy", "mixed", "free", "free", "busy", "busy"],
  ];

  return (
    <>
      <section className="app-panel p-6 sm:p-8">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="eyebrow">Admin / Availability insights</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-brand-700">
              Student Availability Heatmap
            </h1>
            <p className="section-copy mt-3 max-w-2xl">
              Real-time network capacity and academic blockage patterns for
              cohort-level decision making.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button className="btn-secondary">Grid View</button>
            <button className="btn-secondary">Calendar</button>
            <button className="btn-primary">Filter Cohort</button>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.55fr]">
        <div className="space-y-6">
          <article className="app-card p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="muted-label">Today&apos;s status</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand-700">
                  Who is free today?
                </h2>
              </div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                👥
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {todayStatus.map((student) => (
                <div
                  key={student.name}
                  className="flex items-center justify-between gap-3 rounded-[18px] border border-app-border bg-white/80 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(180deg,#e9f1f4_0%,#c7d9e0_100%)] text-xs font-semibold text-brand-700">
                      {student.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")}
                    </div>
                    <p className="text-sm font-semibold text-brand-700">
                      {student.name}
                    </p>
                  </div>

                  <span className="chip">
                    <span
                      className={`status-dot ${student.tone}`}
                      aria-hidden="true"
                    />
                    {student.status}
                  </span>
                </div>
              ))}
            </div>

            <button className="btn-secondary mt-5 w-full justify-center">
              View all 14 students
            </button>
          </article>

          <article className="app-card p-5">
            <p className="text-xl font-semibold tracking-tight text-brand-700">
              Upcoming Absences
            </p>
            <div className="mt-5 space-y-4">
              {absences.map((item) => (
                <div key={item.title} className="flex gap-3">
                  <div className={`mt-1 h-12 w-1 rounded-full ${item.tone}`} />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8ea3ae]">
                      {item.date}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-brand-700">
                      {item.title}
                    </p>
                    <p className="text-sm text-app-muted">{item.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="app-card overflow-hidden bg-[linear-gradient(135deg,#173f4e_0%,#204f61_100%)] p-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#bdd6df]">
              Network capacity
            </p>
            <p className="mt-4 text-5xl font-semibold tracking-tight">84%</p>
            <p className="mt-3 max-w-[18rem] text-sm leading-6 text-[#dbeaf0]">
              Students are more available on Tuesdays than any other day this
              month.
            </p>
          </article>
        </div>

        <article className="app-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-brand-700">
                Weekly Availability Forecast
              </h2>
              <p className="section-copy mt-2">
                Heatmap based on academic schedules and reported leave.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-app-muted">
              <span className="inline-flex items-center gap-2">
                <span className="status-dot busy" />
                Busy
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="status-dot available" />
                Free
              </span>
            </div>
          </div>

          <div className="mt-8 overflow-x-auto">
            <div className="grid min-w-[540px] grid-cols-[72px_repeat(7,minmax(0,1fr))] gap-2 text-center">
              <div />
              {days.map((day) => (
                <div
                  key={day}
                  className="pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8aa0ab]"
                >
                  {day}
                </div>
              ))}

              {times.map((time, rowIndex) => (
                <div key={time} className="contents">
                  <div className="flex items-center justify-end pr-3 text-xs font-semibold text-[#8aa0ab]">
                    {time}
                  </div>
                  {heatmap[rowIndex].map((cell, columnIndex) => (
                    <div
                      key={`${time}-${days[columnIndex]}`}
                      className={`availability-cell ${
                        cell === "free"
                          ? "free"
                          : cell === "mixed"
                            ? "mixed"
                            : cell === "busy"
                              ? "busy"
                              : "border border-dashed border-app-border bg-white/70"
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {insights.map((item) => (
              <div key={item.title} className="soft-stat">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                    {item.symbol}
                  </span>
                  <div>
                    <p className="muted-label">{item.title}</p>
                    <p className="mt-2 text-sm leading-6 text-app-muted">
                      {item.body}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <div className="flex justify-end">
        <button className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-2xl text-white shadow-[0_18px_30px_rgba(23,63,78,0.24)]">
          +
        </button>
      </div>
    </>
  );
}
