import { Link } from "react-router";
import logoImg from "../assets/nixe.svg";
import { routes } from "@/routes";

interface LogoProps {
  width?: number;
  to?: string;
}

export const HomeLogoLink = ({ width = 24, to = routes.HOME }: LogoProps) => {
  return (
    <Link to={to}>
      <img src={logoImg} alt="Home" width={width} />
    </Link>
  );
};
