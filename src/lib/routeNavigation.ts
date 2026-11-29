import { createContext, useContext } from "react";
import { NavigationType, useNavigationType } from "react-router-dom";

// Routes rendered at an explicit location report POP, including normal reader steps.
// Take the action from the router above the animated route snapshot.
export const RouteNavigation = createContext<NavigationType | null>(null);

export function useRouteNavigation() {
  const routerAction = useNavigationType();
  return useContext(RouteNavigation) ?? routerAction;
}
