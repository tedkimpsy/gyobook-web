#pragma once
// Included inside SocialPlot::NetworkFlow::impl. Changes only the angular
// position of each ID, never names, colours, edge records or table order.
struct FlowRing {
 int id[18]{},rank[18]{};
 explicit FlowRing(int n=0){for(int j=0;j<n;++j)id[j]=rank[j]=j;}
 int offset(int node,int other,int n)const{return (rank[other]-rank[node]+n)%n;}
};
inline FlowRing flowRing(const Graph& g){
 const int n=int(g.names.size()),m=int(g.edges.size());
 FlowRing best(n);
 if(n<=3||n>18||m>120||m<2)return best;
 // Cache by ordered endpoints and weights. Names and frame size do not
 // affect geometry. A single per-thread entry avoids growing with the book.
 struct Link{int a,b;double w;};
 struct Cache{int n=0,m=0;Link edge[120]{};FlowRing result;};
 static thread_local Cache last;
 bool same=last.n==n&&last.m==m;
 for(int i=0;i<m&&same;i++){
  const auto& e=g.edges[i];const auto& z=last.edge[i];
  same=int(e.a)==z.a&&int(e.b)==z.b&&e.w==z.w;
 }
 if(same)return last.result;
 double maxW=0.;
 for(int i=0;i<m;i++){
  const auto& e=g.edges[i];last.edge[i]={int(e.a),int(e.b),e.w};maxW=std::max(maxW,e.w);
 }
 // Minimise interleaved ends first. On ties prefer shorter strong links.
 // Common endpoints and reverse links do not count as crossings.
 double weight[18][18]{},len[18]{};
 for(int d=0;d<n;d++)len[d]=std::sin(pi*d/n);
 for(int i=0;i<m;i++){
  const auto& z=last.edge[i];weight[z.a][z.b]+=z.w/maxW;weight[z.b][z.a]+=z.w/maxW;
 }
 int left=std::min(640,240000/std::max(1,m*(m-1)/2)),fewest=100000;
 double cost=1e9;
 auto tryOrder=[&](FlowRing candidate){
  if(left<=0)return false;
  --left;
  for(int j=0;j<n;j++)candidate.rank[candidate.id[j]]=j;
  int crosses=0;double length=0.;
  for(int i=0;i<m;i++){
   auto e=last.edge[i];int lo=candidate.rank[e.a],hi=candidate.rank[e.b];
   if(lo>hi)std::swap(lo,hi);
   length+=len[hi-lo]*(e.w/maxW);
   for(int j=0;j<i;j++){
    const auto& q=last.edge[j];
    if(e.a==q.a||e.a==q.b||e.b==q.a||e.b==q.b)continue;
    int a=candidate.rank[q.a],b=candidate.rank[q.b];
    if(((a>lo&&a<hi)!=(b>lo&&b<hi))&&++crosses>fewest)return false;
   }
  }
  if(crosses>fewest||(crosses==fewest&&length>=cost-1e-10))return false;
  fewest=crosses;cost=length;best=candidate;return true;
 };
 tryOrder(best);
 if(fewest>0&&n<=6){
  FlowRing v=best;
  while(left>0&&std::next_permutation(v.id+1,v.id+n))tryOrder(v);
 }else if(fewest>0){
  // Greedy walks beginning at each vertex. Rotate every candidate so
  // that the original first node remains at the top of the diagram.
  for(int first=0;first<n&&left>0;++first){
   FlowRing v;bool seen[18]{};v.id[0]=first;seen[first]=true;
   for(int i=1;i<n;++i){
    int next=-1;
    for(int k=i-1;k>=0&&next<0;--k){
     double high=0.;
     for(int j=0;j<n;j++)if(!seen[j]&&weight[v.id[k]][j]>high){
      high=weight[v.id[k]][j];next=j;
     }
    }
    if(next<0){next=0;while(seen[next])++next;}
    seen[next]=true;v.id[i]=next;
   }
   std::rotate(v.id,std::find(v.id,v.id+n,0),v.id+n);
   tryOrder(v);
  }
  for(int pass=0;pass<5&&left>0;++pass){
   auto prior=best;bool changed=false;
   for(int i=1;i<n-1&&left>0;++i)for(int j=i+1;j<n&&left>0;++j){
    auto test=prior;std::reverse(test.id+i,test.id+j+1);
    changed|=tryOrder(test);
    if(j-i>2){test=prior;std::swap(test.id[i],test.id[j]);changed|=tryOrder(test);}
   }
   if(!changed)break;
  }
 }
 last.n=n;last.m=m;last.result=best;return best;
}
