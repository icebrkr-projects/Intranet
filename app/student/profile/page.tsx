export default function StudentProfilePage() {
  const connectedProfiles = [
    {
      label: "GitHub Profile",
      placeholder: "github.com/",
      value: "aharrison-dev",
    },
    {
      label: "LinkedIn URL",
      placeholder: "linkedin.com/in/",
      value: "alex-harrison",
    },
    {
      label: "Instagram Handle",
      placeholder: "@",
      value: "alex.codes",
    },
  ];

  const skills = [
    "Python",
    "TensorFlow",
    "React",
    "Node.js",
    "UI/UX Design",
    "Public Speaking",
  ];

  const domains = [
    { label: "Artificial Intelligence", active: true },
    { label: "Web Development", active: false },
    { label: "Data Science", active: false },
    { label: "Cybersecurity", active: false },
  ];

  return (
    <>
      <section className="app-panel p-6 sm:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex flex-col gap-5 md:flex-row md:items-center">
            <div className="relative h-28 w-28 overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#111f26_0%,#304956_100%)] shadow-[0_18px_35px_rgba(23,49,63,0.2)]">
              <div className="absolute inset-x-6 top-4 h-16 rounded-[18px] bg-[radial-gradient(circle_at_top,#394f59_0%,#121d22_70%)]" />
              <div className="absolute inset-x-8 bottom-0 h-14 rounded-t-[28px] bg-[#0e171c]" />
              <div className="absolute bottom-4 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs text-white shadow-[0_8px_16px_rgba(40,91,108,0.24)]">
                ✎
              </div>
            </div>

            <div>
              <p className="eyebrow">Edit profile</p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight text-brand-700">
                Alex Harrison
              </h1>
              <p className="section-copy mt-2">
                Computer Science Undergraduate · Year 3
              </p>
            </div>
          </div>

          <button className="btn-primary self-start">Save Changes</button>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.82fr]">
        <div className="space-y-6">
          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ↗
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Connected Profiles
                </h2>
                <p className="section-copy text-sm">
                  Link the public profiles collaborators should see first.
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              {connectedProfiles.map((profile) => (
                <label key={profile.label} className="block">
                  <span className="mb-2 block text-sm font-medium text-brand-700">
                    {profile.label}
                  </span>
                  <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                    <span className="mr-2 text-sm text-[#9aafb9]">
                      {profile.placeholder}
                    </span>
                    <input
                      className="w-full bg-transparent text-sm text-app-text outline-none"
                      defaultValue={profile.value}
                    />
                  </div>
                </label>
              ))}
            </div>
          </article>

          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ⌘
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Primary Domain
                </h2>
                <p className="section-copy text-sm">
                  Which area of study or industry best describes your focus?
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {domains.map((domain) => (
                <button
                  key={domain.label}
                  className={`domain-pill ${
                    domain.active ? "is-active" : ""
                  }`}
                >
                  {domain.label}
                </button>
              ))}
            </div>
          </article>

          <p className="px-2 text-sm text-app-muted">Last updated 2 days ago</p>
        </div>

        <div className="space-y-6">
          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ✦
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Technical Skills
                </h2>
                <p className="section-copy text-sm">
                  Add tags to showcase your expertise. These help other students
                  find you for collaborations.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {skills.map((skill) => (
                <span key={skill} className="skill-tag">
                  {skill}
                  <span className="text-[0.7rem] text-[#7b919c]">×</span>
                </span>
              ))}
            </div>

            <div className="mt-5">
              <input
                className="input-field"
                placeholder="Type a skill and press enter..."
              />
            </div>
          </article>

          <article className="app-card bg-[linear-gradient(180deg,rgba(255,255,255,0.94)_0%,rgba(236,248,253,0.88)_100%)] p-6">
            <p className="muted-label">Suggested</p>
            <p className="mt-3 text-sm leading-6 text-brand-700">
              Cloud Computing, Docker, GraphQL, Figma, Agile Methodology
            </p>
          </article>

          <div className="flex justify-end px-1">
            <button className="text-sm font-semibold text-[#d35e56]">
              Deactivate Profile
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
