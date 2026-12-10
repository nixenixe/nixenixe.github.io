import { lazy, useContext } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { routes } from "./routes";
import { PrivateRoute } from "./PrivateRoute";
import { RouteBoundary } from "./components/RouteBoundary";
import { sceneConfig } from "./navigation";
import { UserContext } from "./types";

const Profile = lazy(() => import("./scenes/Profile").then(({ Profile }) => ({ default: Profile })));
const EmailConfirmationPage = lazy(() => import("./scenes/EmailConfirmation/EmailConfirmationPage").then(({ EmailConfirmationPage }) => ({ default: EmailConfirmationPage })));
const SignupPage = lazy(() => import("./scenes/Signup/Signup").then(({ SignupPage }) => ({ default: SignupPage })));
const Todo = lazy(() => import("./scenes/Todo").then(({ Todo }) => ({ default: Todo })));
const ChoresPage = lazy(() => import("./scenes/Chores/ChoresPage").then(({ ChoresPage }) => ({ default: ChoresPage })));
const DashboardPage = lazy(() => import("./scenes/Dashboard/DashboardPage").then(({ DashboardPage }) => ({ default: DashboardPage })));
const LoginPage = lazy(() => import("./scenes/Login/LoginPage").then(({ LoginPage }) => ({ default: LoginPage })));
const SignupSuccess = lazy(() => import("./scenes/Signup/SignupSuccess").then(({ SignupSuccess }) => ({ default: SignupSuccess })));
const ForgotPasswordPage = lazy(() => import("./scenes/ResetPassword/ForgotPasswordPage").then(({ ForgotPasswordPage }) => ({ default: ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./scenes/ResetPassword/ResetPasswordPage").then(({ ResetPasswordPage }) => ({ default: ResetPasswordPage })));
const JavaZone = lazy(() => import("./scenes/JavaZone").then(({ JavaZone }) => ({ default: JavaZone })));
const Products = lazy(() => import("./scenes/Products").then(({ Products }) => ({ default: Products })));
const Workouts = lazy(() => import("./scenes/Workouts").then(({ Workouts }) => ({ default: Workouts })));
const Meals = lazy(() => import("./scenes/Meals").then(({ Meals }) => ({ default: Meals })));

const sceneRoutes = [
  { scene: sceneConfig.todo, Component: Todo },
  { scene: sceneConfig.chores, Component: ChoresPage },
  { scene: sceneConfig.javaZone, Component: JavaZone },
  { scene: sceneConfig.products, Component: Products },
  { scene: sceneConfig.workouts, Component: Workouts },
  { scene: sceneConfig.meals, Component: Meals },
  { scene: sceneConfig.profile, Component: Profile },
  { scene: sceneConfig.login, Component: LoginPage },
  { scene: sceneConfig.signup, Component: SignupPage },
  { scene: sceneConfig.signupSuccess, Component: SignupSuccess },
  { scene: sceneConfig.forgotPassword, Component: ForgotPasswordPage },
  { scene: sceneConfig.resetPassword, Component: ResetPasswordPage },
  { scene: sceneConfig.emailConfirmation, Component: EmailConfirmationPage },
];

export const Router = () => {
  const { pathname } = useLocation();
  const userContext = useContext(UserContext);
  const user = userContext?.user;

  return (
    <RouteBoundary resetKey={pathname}>
      <Routes>
        <Route path={routes.HOME} element={
          user && user !== "ERROR"
            ? <DashboardPage />
            : <Navigate to={routes.LOGIN} replace />
        } />
        {sceneRoutes.map(({ scene, Component }) => (
          <Route key={scene.path} path={scene.path} element={
            <PrivateRoute scene={scene}>
              <Component />
            </PrivateRoute>
          } />
        ))}
        <Route path="*" element={<Navigate to={routes.HOME} replace />} />
      </Routes>
    </RouteBoundary>
  );
};
