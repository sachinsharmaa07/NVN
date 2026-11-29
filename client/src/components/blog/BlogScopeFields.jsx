import { FieldError } from "@/components/system/FieldError";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { t } from "@/i18n/t";
import { STATE_CODES } from "@/lib/stateCodes";

const SCOPE_LABEL = {
  india: "blog.editor.scopeIndia",
  state: "blog.editor.scopeState",
  pincode: "blog.editor.scopePincode",
};

/**
 * Who a post is for (M4-SCOPE): the audience, and the state or pincode it needs. Locked once the post exists.
 * where/setWhere: { scope, stateCode, pincode }; scopes: what this role may pick; error: the pincode's.
 */
export function BlogScopeFields({ loaded, scopes, where, setWhere, superAdmin, error }) {
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor="blog-scope">{t("blog.editor.scopeLabel")}</Label>
        <Select
          value={loaded ? (loaded.scope ?? "india") : where.scope}
          onValueChange={(scope) => setWhere((w) => ({ ...w, scope }))}
          disabled={Boolean(loaded) || scopes.length === 1}
        >
          <SelectTrigger id="blog-scope" aria-describedby={loaded ? "blog-scope-hint" : undefined}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(loaded ? [loaded.scope ?? "india"] : scopes).map((s) => (
              <SelectItem key={s} value={s}>
                {t(SCOPE_LABEL[s])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {loaded && (
          <p id="blog-scope-hint" className="text-sm text-muted-foreground">
            {t("blog.editor.scopeLocked")}
          </p>
        )}
      </div>
      {!loaded && where.scope === "state" && superAdmin && (
        <div className="grid gap-2">
          <Label htmlFor="blog-state">{t("blog.editor.stateLabel")}</Label>
          <Select
            value={where.stateCode}
            onValueChange={(stateCode) => setWhere((w) => ({ ...w, stateCode }))}
          >
            <SelectTrigger id="blog-state">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATE_CODES.map((code) => (
                <SelectItem key={code} value={code}>
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!loaded && where.scope === "pincode" && (
        <div className="grid gap-2">
          <Label htmlFor="blog-pin">{t("blog.editor.pincodeLabel")}</Label>
          <Input
            id="blog-pin"
            inputMode="numeric"
            maxLength={6}
            value={where.pincode}
            onChange={(e) =>
              setWhere((w) => ({ ...w, pincode: e.target.value.replace(/\D/g, "") }))
            }
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? "blog-pin-error" : undefined}
          />
          <FieldError id="blog-pin-error">{error}</FieldError>
        </div>
      )}
    </div>
  );
}
