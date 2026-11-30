import { lazy, useContext } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { routes } from "./routes";
import { PrivateRoute } from "./PrivateRoute";
import { RouteBoundary } from "./components/RouteBoundary";
import { UserContext } from "./types";
import { isAllowedUser } from "./access";

const Profile = lazy(() => import("./scenes/Profile").then(({ Profile }) => ({ default: Profile })));
const EmailConfirmationPage = lazy(() => import("./scenes/EmailConfirmation/EmailConfirmationPage").then(({ EmailConfirmationPage }) => ({ default: EmailConfirmationPage })));
const SignupPage = lazy(() => import("./scenes/Signup/Signup").then(({ SignupPage }) => ({ default: SignupPage })));
const Todo = lazy(() => import("./scenes/Todo").then(({ Todo }) => ({ default: Todo })));
const VacationPage = lazy(() => import("./scenes/Vacation/VacationPage").then(({ VacationPage }) => ({ default: VacationPage })));
const LoginPage = lazy(() => import("./scenes/Login/LoginPage").then(({ LoginPage }) => ({ default: LoginPage })));
const SignupSuccess = lazy(() => import("./scenes/Signup/SignupSuccess").then(({ SignupSuccess }) => ({ default: SignupSuccess })));
const ForgotPasswordPage = lazy(() => import("./scenes/ResetPassword/ForgotPasswordPage").then(({ ForgotPasswordPage }) => ({ default: ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./scenes/ResetPassword/ResetPasswordPage").then(({ ResetPasswordPage }) => ({ default: ResetPasswordPage })));
const JavaZone = lazy(() => import("./scenes/JavaZone").then(({ JavaZone }) => ({ default: JavaZone })));
const Products = lazy(() => import("./scenes/Products").then(({ Products }) => ({ default: Products })));
const Workouts = lazy(() => import("./scenes/Workouts").then(({ Workouts }) => ({ default: Workouts })));
const Meals = lazy(() => import("./scenes/Meals").then(({ Meals }) => ({ default: Meals })));

export const Router = () => {
  const { pathname } = useLocation();
  const userContext = useContext(UserContext);

  return (
    <RouteBoundary resetKey={pathname}>
      <Routes>
        <Route path={routes.JAVAZONE.ROOT} element={<JavaZone />} />
        <Route path={routes.LOGIN} element={<LoginPage />} />
        <Route path={routes.SIGNUP} element={<SignupPage />} />
        <Route path={routes.SIGNUP_SUCCESS} element={<SignupSuccess />} />
        <Route path={routes.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={routes.RESET_PASSWORD} element={<ResetPasswordPage />} />
        <Route
          path={routes.EMAIL_CONFIRMATION}
          element={<EmailConfirmationPage />}
        />
        <Route
          path={routes.HOME}
          element={
            <PrivateRoute allowedUserOnly>
              <Todo />
            </PrivateRoute>
          }
        />
        <Route
          path={routes.PROFILE}
          element={
            <PrivateRoute>
              <Profile />
            </PrivateRoute>
          }
        />
        <Route
          path={routes.VACATION}
          element={
            <PrivateRoute allowedUserOnly>
              <VacationPage />
            </PrivateRoute>
          }
        />
        <Route
          path={routes.PRODUCTS}
          element={
            <PrivateRoute allowedUserOnly>
              <Products />
            </PrivateRoute>
          }
        />

        <Route
          path={routes.WORKOUTS}
          element={
            <PrivateRoute allowedUserOnly>
              <Workouts />
            </PrivateRoute>
          }
        />

        <Route
          path={routes.MEALS.ROOT}
          element={
            <PrivateRoute allowedUserOnly>
              <Meals />
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to={isAllowedUser(userContext?.user) ? routes.HOME : routes.JAVAZONE.PROGRAM} replace />} />
      </Routes>
    </RouteBoundary>
  );
};
