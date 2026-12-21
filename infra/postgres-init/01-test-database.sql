-- Integration tests truncate tables: they get their own database, never the dev one.
CREATE DATABASE koldundev_cv_test OWNER cv;
