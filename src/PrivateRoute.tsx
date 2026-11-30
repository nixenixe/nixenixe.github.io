import { type ReactNode, useContext } from "react";
import { Navigate } from "react-router-dom";
import { UserContext } from "./types";
import { isAllowedUser } from "./access";
import { routes } from "./routes";

type PrivateRouteProps = {
  children: ReactNode;
  allowedUserOnly?: boolean;
};

export function PrivateRoute({ children, allowedUserOnly = false }: PrivateRouteProps) {
  const userContext = useContext(UserContext);
  const user = userContext?.user;
  if (allowedUserOnly && !isAllowedUser(user)) {
    return <Navigate to={routes.JAVAZONE.PROGRAM} replace />;
  }
  if (!user || user === "ERROR") {
    return <Navigate to={routes.LOGIN} replace />;
  }

  return children;
}
