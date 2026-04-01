"use client";

import Image from "next/image";

type StudentCardProps = {
  student: {
    data: {
      timetable?: {
        student_info?: {
          name?: string;
          department?: string;
          registration_number?: string;
        };
      };
      attendance?: {
        student_info?: {
          name?: string;
          department?: string;
          registration_number?: string;
        };
      };
    };
  };
  profile?: {
    avatar_url?: string;
  };
};

export default function StudentCard({ student, profile }: StudentCardProps) {
  const info = student?.data?.timetable?.student_info || student?.data?.attendance?.student_info;
  const name = info?.name || "Student";
  const department = info?.department || "";
  const avatarUrl = profile?.avatar_url;

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition">
      
      {/* Top */}
      <div className="flex items-center gap-3 mb-3">
        <div className="relative w-10 h-10 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg, #7d7d7d, #a7a7a7)" }}>
          {avatarUrl ? (
            <Image src={avatarUrl} alt={name} fill sizes="40px" className="object-cover" />
          ) : (
            <span className="text-white font-bold text-sm tracking-wide">
              {name.trim().charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        
        <div>
          <h3 className="text-sm font-semibold truncate max-w-[140px]" title={name}>
            {name}
          </h3>
          <p className="text-xs text-gray-500 truncate max-w-[140px]" title={department}>
            {department}
          </p>
        </div>

        <span className="ml-auto text-xs px-2 py-1 rounded-full" style={{ background: "#eeeeee", color: "#6a6a6a" }}>
          Available
        </span>
      </div>

      {/* Skills */}
      <div className="flex flex-wrap gap-2 mb-3">
        <span className="text-xs px-2 py-1 rounded" style={{ background: "#eaeaea", color: "#505050" }}>React</span>
        <span className="text-xs px-2 py-1 rounded" style={{ background: "#eaeaea", color: "#505050" }}>Python</span>
      </div>

      {/* Bottom */}
      <div className="flex justify-between text-xs text-gray-500">
        <button>📩</button>
        <button>📞</button>
        <button className="font-medium" style={{ color: "#7d7d7d" }}>
          View Profile
        </button>
      </div>
    </div>
  );
}
