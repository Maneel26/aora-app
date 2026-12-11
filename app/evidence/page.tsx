import { MyExperienceExperience } from "@/components/experience/MyExperienceExperience";
import { experienceProfile } from "@/lib/experience/profile";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";

export default function MyExperiencePage() {
  // Authoring (Add experience, Replace CV, Edit portfolio) exists only when running Aora locally.
  return <MyExperienceExperience initialProfile={experienceProfile} authoring={devSurfacesEnabled()} />;
}
