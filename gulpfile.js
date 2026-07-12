var gulp = require('gulp');
var connect = require('gulp-connect');

gulp.task('connect', function () {
  connect.server({
    root: '.',
    port: 8080,
    livereload: true,
    index: 'flappy.html'
  });
});

gulp.task('reload', function () {
  return gulp.src('flappy.html')
    .pipe(connect.reload());
});

gulp.task('watch', function () {
  gulp.watch(['flappy.html', 'assets/css/*.css', 'src/*.js'], gulp.series('reload'));
});

gulp.task('default', gulp.parallel('connect', 'watch'));
