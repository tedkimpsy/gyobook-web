#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <limits>
#include <numeric>
#include <vector>

// C++17, presentation independent. Quantiles use R's documented type 7.
// Box whiskers use observed values inside the Tukey 1.5-IQR fences; they
// are not identical to the min/max when outlying observations exist.
// https://stat.ethz.ch/R-manual/R-devel/library/stats/html/quantile.html
// https://itl.nist.gov/div898/handbook/prc/section1/prc16.htm
namespace SocialDistStats {
using Values=std::vector<double>;
constexpr double tinyUnit=1e-12,largeUnit=1e14;
constexpr size_t maxObservations=8192;
struct Range{double left{},right{};double width()const{return right-left;}};
struct Box{double low{},q1{},median{},q3{},high{};Values outliers;};
struct Histogram{
 Values edges,count;
 bool constant=false,prebinned=false;
};
struct Kernel{
 Values x;
 std::vector<Values> y;double bandwidth=0.,peak=0.;
 std::vector<bool> degenerate;
};
struct Lorenz{Values people,income;double gini=0.;};
inline bool finite(const Values& v){
 return v.size()<=maxObservations&&std::all_of(v.begin(),v.end(),[](double x){return std::isfinite(x)&&std::abs(x)<=largeUnit;});
}
inline bool shape(const Values& sorted){return !sorted.empty()&&finite(sorted)&&std::is_sorted(sorted.begin(),sorted.end());}
inline double nearestUnit(double x){
 return std::max(tinyUnit,std::abs(x)*std::numeric_limits<double>::epsilon()*64.);
}
inline Range inflate(double a,double b){
 if(b-a>nearestUnit(std::max(std::abs(a),std::abs(b))))return {a,b};
 // Constant observations retain their stated value; only the drawn axis
 // gains breathing room. Very small-unit variables avoid a default ±1.
 const double step=std::max(tinyUnit,std::abs(a)*.05);
 return {a-step,b+step};
}
inline double quantile(const Values& sorted,double p){
 const double k=std::clamp(p,0.,1.)*double(sorted.size()-1);
 const size_t i=size_t(k),j=std::min(sorted.size()-1,i+1);
 return sorted[i]+(sorted[j]-sorted[i])*(k-double(i));
}
inline bool box(const Values& sorted,Box& o){
 if(!shape(sorted))return false;
 Box result;
 result.q1=quantile(sorted,.25);result.median=quantile(sorted,.50);result.q3=quantile(sorted,.75);
 const double ext=1.5*(result.q3-result.q1);
 auto a=std::lower_bound(sorted.begin(),sorted.end(),result.q1-ext);
 auto b=std::upper_bound(a,sorted.end(),result.q3+ext);
 // At least one observation is in [Q1-1.5 IQR, Q3+1.5 IQR].
 if(a==b)return false;
 result.low=*a;result.high=*std::prev(b);
 result.outliers.insert(result.outliers.end(),sorted.begin(),a);
 result.outliers.insert(result.outliers.end(),b,sorted.end());
 o=std::move(result);return true;
}
inline int automaticBins(const Values& sorted){
 const double span=sorted.back()-sorted.front();
 if(span<=nearestUnit(std::max(std::abs(sorted.front()),std::abs(sorted.back()))))return 1;
 const double fd=2.*(quantile(sorted,.75)-quantile(sorted,.25))/std::cbrt(double(sorted.size()));
 if(fd>0.&&std::isfinite(span/fd))
  return int(std::clamp(std::ceil(span/fd),1.,48.));
 return int(std::clamp(std::ceil(std::log2(double(sorted.size())))+1.,1.,48.));
}
inline bool makeHistogram(const Values& sorted,int bins,Histogram& o){
 if(!shape(sorted)||bins<0||bins>80)return false;
 Histogram r;
 const Range trueRange{sorted.front(),sorted.back()};
 Range span=inflate(trueRange.left,trueRange.right);
 r.constant=trueRange.width()==0.;
 const int n=bins?bins:automaticBins(sorted);r.edges.reserve(n+1);r.count.assign(n,0.);
 for(int j=0;j<=n;j++)r.edges.push_back(j==n?span.right:span.left+span.width()*double(j)/n);
 if(!std::is_sorted(r.edges.begin(),r.edges.end())||std::adjacent_find(r.edges.begin(),r.edges.end())!=r.edges.end())return false;
 for(auto v:sorted){
  const auto i=std::upper_bound(r.edges.begin(),r.edges.end(),v)-r.edges.begin()-1;
  ++r.count[std::clamp(i,std::ptrdiff_t(0),std::ptrdiff_t(n-1))];
 }
 o=std::move(r);return true;
}
// External counts may use unequal-width contiguous bins. For these bins the
// correct visual encoding is density (area proportional to frequency), not
// bar height proportional to frequency. No missing bins are synthesized.
inline bool countedHistogram(const std::vector<std::array<double,3>>& rows,Histogram& o){
 if(rows.empty()||rows.size()>80)return false;
 Histogram r;r.prebinned=true;
 for(size_t i=0;i<rows.size();++i){
  auto [a,b,n]=rows[i];
  if(!std::isfinite(a)||!std::isfinite(b)||!std::isfinite(n)||std::abs(a)>largeUnit||std::abs(b)>largeUnit||
     n<0.||n>1e9||std::floor(n)!=n||b-a<=nearestUnit(std::max(std::abs(a),std::abs(b))))return false;
  if(i&&std::abs(a-r.edges.back())>nearestUnit(a))return false;
  if(i&&b<=r.edges.back())return false;
  if(!i)r.edges.push_back(a);
  r.edges.push_back(b);r.count.push_back(n);
 }
 if(std::accumulate(r.count.begin(),r.count.end(),0.)<=0.)return false;
 o=std::move(r);return true;
}
inline Values histogramHeights(const Histogram& h,bool density){
 Values out=h.count;
 if(!density||out.size()+1!=h.edges.size())return out;
 const double total=std::accumulate(out.begin(),out.end(),0.);
 if(total<=0.)return {};
 for(size_t j=0;j<out.size();++j){const double w=h.edges[j+1]-h.edges[j];if(w<=0.)return {};out[j]/=(total*w);}
 return out;
}
inline double robustSigma(const Values& sorted){
 if(sorted.size()<2)return 0.;
 const double range=sorted.back()-sorted.front();if(range<=0.)return 0.;
 double mean=0.,sum=0.;size_t n=0;
 // Translated and scaled running variance avoids cancellation with large
 // offsets or opposite signs.
 for(auto x:sorted){const auto r=(x-sorted.front())/range;const auto delta=r-mean;mean+=delta/double(++n);sum+=delta*(r-mean);}
 const auto s=std::sqrt(std::max(0.,sum)/double(n-1))*range;
 const auto iqr=quantile(sorted,.75)-quantile(sorted,.25);
 return iqr>0.?std::min(s,iqr/1.349):s;
}
// Gaussian using h as the kernel standard deviation. Automatic rule follows
// the Silverman/R nrd0 normal-reference factor, taking the median of positive
// group estimates for a *common* comparison bandwidth. For fully constant
// data, the caller labels the fallback explicitly.
// https://stat.ethz.ch/R-manual/R-devel/library/stats/help/bandwidth.html
inline bool kde(const std::vector<Values>& groups,double supplied,Kernel& o){
 if(groups.empty()||groups.size()>12||!std::isfinite(supplied)||supplied<0.||supplied>largeUnit)return false;
 double lo=largeUnit,hi=-largeUnit;
 Kernel r;Values refs;
 for(const auto& g:groups){
  if(!shape(g))return false;
  const double sigma=robustSigma(g);
  r.degenerate.push_back(g.front()==g.back());
  if(sigma>0.)refs.push_back(.9*sigma*std::pow(double(g.size()),-.2));
  lo=std::min(lo,g.front());hi=std::max(hi,g.back());
 }
 const double eps=nearestUnit(std::max(std::abs(lo),std::abs(hi)));
 if(supplied&&supplied<eps)return false;
 std::sort(refs.begin(),refs.end());
 const double baseline=refs.empty()?std::max({(hi-lo)*.05,eps*8.,std::abs(lo)*.01}):quantile(refs,.5);
 const double h=supplied?supplied:std::max(baseline,eps);
 if(!std::isfinite(h)||h<=0.)return false;
 r.bandwidth=h;
 lo-=4.5*h;hi+=4.5*h;
 const int uniform=128;
 r.x.reserve(uniform+1+groups.size()*8);
 for(int i=0;i<=uniform;i++)r.x.push_back(i==uniform?hi:lo+(hi-lo)*i/uniform);
 // Seed each central region and extrema as well as the regular grid. When
 // the overall range is wide, a narrow group peak is not silently missed.
 for(const auto& g:groups){
  for(double q:{0.,.125,.25,.5,.75,.875,1.}){
   const double x=quantile(g,q);r.x.push_back(x);
   if(hi-lo>35.*h){
    r.x.push_back(std::max(lo,x-2.*h));r.x.push_back(std::min(hi,x+2.*h));
   }
  }
 }
 std::sort(r.x.begin(),r.x.end());
 r.x.erase(std::unique(r.x.begin(),r.x.end()),r.x.end());
 for(const auto& g:groups){
  Values y;y.reserve(r.x.size());
  constexpr double invSqrt2pi=.39894228040143267794;
  const double weight=invSqrt2pi/(double(g.size())*h);
  for(auto x:r.x){
   auto a=std::lower_bound(g.begin(),g.end(),x-8*h);
   auto b=std::upper_bound(a,g.end(),x+8*h);
   double total=0.;for(;a!=b;++a){const double z=(x-*a)/h;total+=std::exp(-.5*z*z);}
   y.push_back(weight*total);r.peak=std::max(r.peak,y.back());
  }
  r.y.push_back(std::move(y));
 }
 if(!std::isfinite(r.peak)||r.peak<=0.)return false;
 o=std::move(r);return true;
}
// Unweighted nonnegative observations. Zero values are real observations;
// zero total is undefined. Use every original value for the exact Gini;
// the rendering adapter, if needed, can decimate display points separately.
// https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SI.POV.GINI
inline bool lorenz(const Values& sorted,Lorenz& o){
 if(!shape(sorted)||sorted.front()<0.||sorted.back()<=0.)return false;
 const double max=sorted.back();if(!std::isfinite(max))return false;
 double total=0.;for(auto x:sorted)total+=x/max;
 if(!std::isfinite(total)||total<=0.)return false;
 Lorenz r;r.people.reserve(sorted.size()+1);r.income.reserve(sorted.size()+1);
 r.people.push_back(0.);r.income.push_back(0.);
 double soFar=0.,doubleArea=0.;const double n=double(sorted.size());
 for(size_t i=0;i<sorted.size();++i){
  soFar+=sorted[i]/max;
  const double q=i+1==sorted.size()?1.:std::clamp(soFar/total,r.income.back(),1.);
  doubleArea+=(r.income.back()+q)/n;
  r.people.push_back(double(i+1)/n);r.income.push_back(q);
 }
 r.gini=std::clamp(1.-doubleArea,0.,1.);
 o=std::move(r);return true;
}
}
