import { MoonIcon } from "@/components/system/icons/MoonIcon";
import { SunIcon } from "@/components/system/icons/SunIcon";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";
import { t } from "@/i18n/t";

/*
 * One tap between light and dark (FE-3), always in the top bar. It flips what is on screen now, so from
 * "Match device" it picks the opposite of the device; Match device stays in the account menu.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "dark" ? "light" : "dark";
  const Icon = resolvedTheme === "dark" ? SunIcon : MoonIcon;
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      aria-label={t("shell.theme.switchTo", { theme: t(`app.theme.${next}`) })}
    >
      <Icon aria-hidden="true" className="size-5" />
    </Button>
  );
}
