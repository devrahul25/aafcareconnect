import TrainingReports from "@/components/dashboard/TrainingReports";

/** Managers and trainers: everything about the learners assigned to them. */
export default function Team() {
  return <TrainingReports source="team" title="My Team" subtitle="Progress, courses and certificates for the learners assigned to you" />;
}
