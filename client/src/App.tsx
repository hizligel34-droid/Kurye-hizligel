import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Demo from "@/pages/Demo";
import AdsReport from "@/pages/AdsReport";
import CourierProfile from "@/pages/CourierProfile";
import Membership from "@/pages/Membership";
import AdminControl from "@/pages/AdminControl";
import InternalDesk from "@/pages/InternalDesk";
import Reis from "@/pages/Reis";

function Router() {
  return <Switch><Route path="/" component={Home}/><Route path="/order" component={Home}/><Route path="/track" component={Home}/><Route path="/demo" component={Demo}/><Route path="/ads-report" component={AdsReport}/><Route path="/courier-profile" component={CourierProfile}/><Route path="/membership" component={Membership}/><Route path="/admin-control" component={AdminControl}/><Route path="/ic-operasyon" component={InternalDesk}/><Route path="/reis" component={Reis}/><Route path="/chat" component={Home}/><Route path="/panel" component={Home}/><Route path="/account" component={Home}/><Route path="/404" component={NotFound}/><Route component={NotFound}/></Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster/><Router/></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
