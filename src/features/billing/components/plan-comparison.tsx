import { Check, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FREE_ELEMENT_TYPES,
  PRO_ELEMENT_TYPES,
  type AccountPlan,
} from "@/core/schema/element-access";
import { NODE_DEFINITIONS, type NodeType } from "@/core/schema/node-types";

function ElementList({ types, locked }: { types: readonly NodeType[]; locked?: boolean }) {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
      {types.map((type) => (
        <li key={type} className="flex items-center gap-2">
          {locked ? (
            <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
          ) : (
            <Check className="size-3.5 text-primary" aria-hidden="true" />
          )}
          {NODE_DEFINITIONS[type].label}
        </li>
      ))}
    </ul>
  );
}

/** Free versus Pro: which elements each plan includes. Read from the same rules the editor enforces. */
export function PlanComparison({ plan, priceLabel }: { plan: AccountPlan; priceLabel: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className={plan === "free" ? "ring-2 ring-primary" : undefined}>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Free</CardTitle>
            {plan === "free" ? <Badge>Your plan</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">Build, edit and export with the basic elements.</p>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-medium">{FREE_ELEMENT_TYPES.length} elements</p>
          <ElementList types={FREE_ELEMENT_TYPES} />
        </CardContent>
      </Card>

      <Card className={plan === "pro" ? "ring-2 ring-primary" : undefined}>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Pro</CardTitle>
            {plan === "pro" ? <Badge>Your plan</Badge> : <Badge>{priceLabel} once</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            Everything in Free, plus the advanced form and layout elements. Pay once, no renewal.
          </p>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-medium">
            {FREE_ELEMENT_TYPES.length + PRO_ELEMENT_TYPES.length} elements
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Included in Free
          </p>
          <ElementList types={FREE_ELEMENT_TYPES} />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pro only
          </p>
          <ElementList types={PRO_ELEMENT_TYPES} locked={plan === "free"} />
        </CardContent>
      </Card>
    </div>
  );
}
