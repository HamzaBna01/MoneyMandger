import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export function ProfileAvatar({ name, photo, className }: {
  name: string;
  photo?: string | null;
  className?: string;
}) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase();
  return (
    <Avatar className={className}>
      {photo && <AvatarImage src={photo} alt="" />}
      <AvatarFallback className="bg-primary/15 text-sm font-bold text-primary">
        {initials || "?"}
      </AvatarFallback>
    </Avatar>
  );
}
