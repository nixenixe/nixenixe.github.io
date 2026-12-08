export type DashboardTodo = {
  id: string;
  title: string;
  duration_minutes: number;
};

export type DashboardMeal = {
  id: string;
  meal_date: string;
  recipe_id: string | null;
  title: string | null;
  recipe_name: string;
  servings: number;
};

export type DashboardShoppingItem = {
  id: string;
  name: string;
  category: string;
  quantity: number | null;
  unit: string | null;
};

export type Dashboard = {
  date: string;
  week_start: string;

  todos: {
    total: number;
    completed: number;
    remaining: number;
    remaining_minutes: number;
    items: DashboardTodo[];
  };

  meal_plan: {
    today: DashboardMeal[];
    upcoming: DashboardMeal[];
  };

  shopping_list: {
    total: number;
    checked: number;
    remaining: number;
    items: DashboardShoppingItem[];
  };

  products: {
    threshold_days: number;
    count: number;
    running_low: DashboardProduct[];
  };

  workouts: {
    count: number;
    total_minutes: number;
    distance_km: number;
    elevation_m: number;
  };
};

export type DashboardProduct = {
  id: string;
  name: string;
  category: string;
  stock: number;
  average_lifetime: number | null;
  days_until_next_opening: number;
  brand: string | null;
};