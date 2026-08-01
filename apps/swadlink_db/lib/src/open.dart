import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';

/// Opens a persistent connection backed by [file].
/// The caller is responsible for ensuring [file]'s parent directory exists.
QueryExecutor openFileConnection(File file) {
  return LazyDatabase(() async {
    return NativeDatabase.createInBackground(file);
  });
}

/// Opens an in-process in-memory database.
/// All data is lost when the database is closed.
/// Use this in tests and anywhere persistence is not required.
QueryExecutor openMemoryConnection() {
  return NativeDatabase.memory();
}
