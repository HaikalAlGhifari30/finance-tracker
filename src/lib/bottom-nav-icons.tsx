import {
  Home,
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  List,
  Trophy,
  HandCoins,
  BarChart3,
  Tag,
  Users,
} from "lucide-react";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";

export function getBottomNavIcon(key: string) {
  switch (key) {
    case "accounts":
      return Wallet;
    case "income":
      return TrendingUp;
    case "expenses":
      return TrendingDown;
    case "bills":
      return Receipt;
    case "budget":
      return List;
    case "savings":
      return Trophy;
    case "gold":
      return GoldBarIcon;
    case "debts":
      return HandCoins;
    case "reports":
      return BarChart3;
    case "categories":
      return Tag;
    case "members":
      return Users;
    default:
      return Home;
  }
}
