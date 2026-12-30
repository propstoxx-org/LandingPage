import Professional from "./Propessional/page"
import Different from "./Different/page"
import  AboutSection from "./components/Last" 
import View from "./View/page"
export default function Home() {
  return (
    <main>
    <Professional/>
    
      <Different/>
      <View/>
      <AboutSection/>
    </main>
  );
}