export const routes = {
  HOME: "/",
  TODO: "/todo",
  PRODUCTS: "/products",
  WORKOUTS: "/workouts",
  MEALS: {
    ROOT: "/meals/*",
    PLANNER: "/meals/planner",
    RECIPES: "/meals/recipes",
  },
  PROFILE: "/profile",
  EMAIL_CONFIRMATION: "/email-confirmation",
  LOGIN: "/login",
  SIGNUP: "/signup",
  SIGNUP_SUCCESS: "/signup-success",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  JAVAZONE: {
    ROOT: "/javazone/*",
    PROGRAM: "/javazone/program",
    FAVORITES: "/javazone/favorites",
    CALENDAR: "/javazone/calendar",
  },
};
