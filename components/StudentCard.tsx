"use client";

type StudentCardProps = {
  student: {
    data: {
      timetable?: {
        student_info?: {
          name?: string;
          department?: string;
        };
      };
    };
  };
};

export default function StudentCard({ student }: StudentCardProps) {
  const info = student?.data?.timetable?.student_info;

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition">
      
      {/* Top */}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full bg-gray-300" />
        
        <div>
          <h3 className="text-sm font-semibold">
            {info?.name || "Student"}
          </h3>
          <p className="text-xs text-gray-500">
            {info?.department}
          </p>
        </div>

        <span className="ml-auto text-xs bg-teal-100 text-teal-600 px-2 py-1 rounded-full">
          Available
        </span>
      </div>

      {/* Skills */}
      <div className="flex flex-wrap gap-2 mb-3">
        <span className="text-xs bg-gray-100 px-2 py-1 rounded">React</span>
        <span className="text-xs bg-gray-100 px-2 py-1 rounded">Python</span>
      </div>

      {/* Bottom */}
      <div className="flex justify-between text-xs text-gray-500">
        <button>📩</button>
        <button>📞</button>
        <button className="text-teal-600 font-medium">
          View Profile
        </button>
      </div>
    </div>
  );
}
