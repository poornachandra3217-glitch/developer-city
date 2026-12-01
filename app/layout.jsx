import './styles.css';
export const metadata = {title:{default:'Developer City · Poorna Chandra',template:'%s · Developer City'},description:'Poorna Chandra’s interactive portfolio covering data engineering, web development and algorithms.'};
export default function Layout({children}) {
  return <html lang="en"><body>{children}</body></html>;
}
