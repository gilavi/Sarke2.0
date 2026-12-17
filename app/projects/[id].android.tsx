import { ProjectDetail } from '../../features/project-detail';
import { HomeThemeProvider } from '../../features/android-home/HomeThemeProvider';

export default function AndroidProjectRoute() {
  return <HomeThemeProvider><ProjectDetail /></HomeThemeProvider>;
}
