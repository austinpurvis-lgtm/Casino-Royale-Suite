import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "./components/layout";
import NotFound from "@/pages/not-found";
import Lobby from "./pages/lobby";
import Slots from "./pages/slots";
import Dice from "./pages/dice";
import Roulette from "./pages/roulette";
import Blackjack from "./pages/blackjack";
import Poker from "./pages/poker";
import Baccarat from "./pages/baccarat";
import War from "./pages/war";
import Coinflip from "./pages/coinflip";
import HiLo from "./pages/hilo";
import Keno from "./pages/keno";
import Plinko from "./pages/plinko";
import VideoPoker from "./pages/videopoker";
import Crash from "./pages/crash";
import Wheel from "./pages/wheel";
import DragonTiger from "./pages/dragontiger";
import SicBo from "./pages/sicbo";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Lobby} />
        <Route path="/slots" component={Slots} />
        <Route path="/dice" component={Dice} />
        <Route path="/roulette" component={Roulette} />
        <Route path="/blackjack" component={Blackjack} />
        <Route path="/poker" component={Poker} />
        <Route path="/baccarat" component={Baccarat} />
        <Route path="/war" component={War} />
        <Route path="/coinflip" component={Coinflip} />
        <Route path="/hilo" component={HiLo} />
        <Route path="/keno" component={Keno} />
        <Route path="/plinko" component={Plinko} />
        <Route path="/videopoker" component={VideoPoker} />
        <Route path="/crash" component={Crash} />
        <Route path="/wheel" component={Wheel} />
        <Route path="/dragontiger" component={DragonTiger} />
        <Route path="/sicbo" component={SicBo} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
