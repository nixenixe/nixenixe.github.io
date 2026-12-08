import { type ReactNode, useContext } from "react";
import { matchPath, Navigate, useLocation } from "react-router-dom";
import { UserContext } from "./types";
import { canAccessScene, type SceneDefinition } from "./navigation";
import { routes } from "./routes";

type PrivateRouteProps = {
  children: ReactNode;
  scene: SceneDefinition;
};

export function PrivateRoute({ children, scene }: PrivateRouteProps) {
  const userContext = useContext(UserContext);
  const { pathname } = useLocation();
  const defaultPath = scene.defaultPath && matchPath(scene.path, pathname)?.params["*"] === ""
    ? scene.defaultPath
    : undefined;
  if (!canAccessScene(scene, userContext?.user, defaultPath ?? pathname)) {
    return <Navigate to={routes.HOME} replace />;
  }
  if (defaultPath) {
    return <Navigate to={defaultPath} replace />;
  }

  return children;
}
