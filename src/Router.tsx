import { Routes, Route, Navigate } from "react-router-dom";
import { routes } from "./routes";
import { Profile } from "./scenes/Profile";
import { EmailConfirmationPage } from "./scenes/EmailConfirmation/EmailConfirmationPage";
import { SignupPage } from "./scenes/Signup/Signup";
import { Todo } from "./scenes/Todo";
import { VacationPage } from "./scenes/Vacation/VacationPage";
import { PrivateRoute } from "./PrivateRoute";
import { LoginPage } from "./scenes/Login/LoginPage";
import { SignupSuccess } from "./scenes/Signup/SignupSuccess";
import { ForgotPasswordPage } from "./scenes/ResetPassword/ForgotPasswordPage";
import { ResetPasswordPage } from "./scenes/ResetPassword/ResetPasswordPage";
import { JavaZone } from "./scenes/JavaZone";
import { Products } from "./scenes/Products";
import { Workouts } from "./scenes/Workouts";
import { Meals } from "./scenes/Meals";

export const Router = () => {
  return (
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
          <PrivateRoute>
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
          <PrivateRoute>
            <VacationPage />
          </PrivateRoute>
        }
      />
      <Route
        path={routes.PRODUCTS}
        element={
          <PrivateRoute>
            <Products />
          </PrivateRoute>
        }
      />

      <Route
        path={routes.WORKOUTS}
        element={
          <PrivateRoute>
            <Workouts />
          </PrivateRoute>
        }
      />

      <Route
        path={routes.MEALS.ROOT}
        element={
          <PrivateRoute>
            <Meals />
          </PrivateRoute>
        }
      />

      <Route path="*" element={<Navigate to={routes.HOME} replace />} />
    </Routes>
  );
};
