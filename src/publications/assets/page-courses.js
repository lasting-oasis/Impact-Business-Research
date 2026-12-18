/* Holds page-review.js back while the other courses' review index loads. */
(function (I, d) {
  var D = I.data, X = D.reviewIndex, s = d.createElement("script"), k;
  for (k in I.store.load().lessons) if (!X.lessons[k]) {
    D.held = X;
    D.reviewIndex = 0;
    s.src = X.base + "assets/data/review-index-more.js?" + Date.now();
    return d.body.appendChild(s);
  }
})(IBR, document);
