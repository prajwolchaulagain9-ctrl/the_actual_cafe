// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'database.dart';

// ignore_for_file: type=lint
class $OutboxRowsTable extends OutboxRows
    with TableInfo<$OutboxRowsTable, OutboxRow> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $OutboxRowsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _seqMeta = const VerificationMeta('seq');
  @override
  late final GeneratedColumn<int> seq = GeneratedColumn<int>(
    'seq',
    aliasedName,
    false,
    hasAutoIncrement: true,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'PRIMARY KEY AUTOINCREMENT',
    ),
  );
  static const VerificationMeta _kindMeta = const VerificationMeta('kind');
  @override
  late final GeneratedColumn<String> kind = GeneratedColumn<String>(
    'kind',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _idempotencyKeyMeta = const VerificationMeta(
    'idempotencyKey',
  );
  @override
  late final GeneratedColumn<String> idempotencyKey = GeneratedColumn<String>(
    'idempotency_key',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _payloadMeta = const VerificationMeta(
    'payload',
  );
  @override
  late final GeneratedColumn<String> payload = GeneratedColumn<String>(
    'payload',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _createdAtMeta = const VerificationMeta(
    'createdAt',
  );
  @override
  late final GeneratedColumn<int> createdAt = GeneratedColumn<int>(
    'created_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _stateMeta = const VerificationMeta('state');
  @override
  late final GeneratedColumn<String> state = GeneratedColumn<String>(
    'state',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _attemptsMeta = const VerificationMeta(
    'attempts',
  );
  @override
  late final GeneratedColumn<int> attempts = GeneratedColumn<int>(
    'attempts',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _lastAttemptAtMeta = const VerificationMeta(
    'lastAttemptAt',
  );
  @override
  late final GeneratedColumn<int> lastAttemptAt = GeneratedColumn<int>(
    'last_attempt_at',
    aliasedName,
    true,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _lastErrorMeta = const VerificationMeta(
    'lastError',
  );
  @override
  late final GeneratedColumn<String> lastError = GeneratedColumn<String>(
    'last_error',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _orderIdMeta = const VerificationMeta(
    'orderId',
  );
  @override
  late final GeneratedColumn<String> orderId = GeneratedColumn<String>(
    'order_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _billNumberMeta = const VerificationMeta(
    'billNumber',
  );
  @override
  late final GeneratedColumn<String> billNumber = GeneratedColumn<String>(
    'bill_number',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _serverOrderIdMeta = const VerificationMeta(
    'serverOrderId',
  );
  @override
  late final GeneratedColumn<String> serverOrderId = GeneratedColumn<String>(
    'server_order_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    seq,
    kind,
    idempotencyKey,
    payload,
    createdAt,
    state,
    attempts,
    lastAttemptAt,
    lastError,
    orderId,
    billNumber,
    serverOrderId,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'outbox_entries';
  @override
  VerificationContext validateIntegrity(
    Insertable<OutboxRow> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('seq')) {
      context.handle(
        _seqMeta,
        seq.isAcceptableOrUnknown(data['seq']!, _seqMeta),
      );
    }
    if (data.containsKey('kind')) {
      context.handle(
        _kindMeta,
        kind.isAcceptableOrUnknown(data['kind']!, _kindMeta),
      );
    } else if (isInserting) {
      context.missing(_kindMeta);
    }
    if (data.containsKey('idempotency_key')) {
      context.handle(
        _idempotencyKeyMeta,
        idempotencyKey.isAcceptableOrUnknown(
          data['idempotency_key']!,
          _idempotencyKeyMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_idempotencyKeyMeta);
    }
    if (data.containsKey('payload')) {
      context.handle(
        _payloadMeta,
        payload.isAcceptableOrUnknown(data['payload']!, _payloadMeta),
      );
    } else if (isInserting) {
      context.missing(_payloadMeta);
    }
    if (data.containsKey('created_at')) {
      context.handle(
        _createdAtMeta,
        createdAt.isAcceptableOrUnknown(data['created_at']!, _createdAtMeta),
      );
    } else if (isInserting) {
      context.missing(_createdAtMeta);
    }
    if (data.containsKey('state')) {
      context.handle(
        _stateMeta,
        state.isAcceptableOrUnknown(data['state']!, _stateMeta),
      );
    } else if (isInserting) {
      context.missing(_stateMeta);
    }
    if (data.containsKey('attempts')) {
      context.handle(
        _attemptsMeta,
        attempts.isAcceptableOrUnknown(data['attempts']!, _attemptsMeta),
      );
    }
    if (data.containsKey('last_attempt_at')) {
      context.handle(
        _lastAttemptAtMeta,
        lastAttemptAt.isAcceptableOrUnknown(
          data['last_attempt_at']!,
          _lastAttemptAtMeta,
        ),
      );
    }
    if (data.containsKey('last_error')) {
      context.handle(
        _lastErrorMeta,
        lastError.isAcceptableOrUnknown(data['last_error']!, _lastErrorMeta),
      );
    }
    if (data.containsKey('order_id')) {
      context.handle(
        _orderIdMeta,
        orderId.isAcceptableOrUnknown(data['order_id']!, _orderIdMeta),
      );
    }
    if (data.containsKey('bill_number')) {
      context.handle(
        _billNumberMeta,
        billNumber.isAcceptableOrUnknown(data['bill_number']!, _billNumberMeta),
      );
    }
    if (data.containsKey('server_order_id')) {
      context.handle(
        _serverOrderIdMeta,
        serverOrderId.isAcceptableOrUnknown(
          data['server_order_id']!,
          _serverOrderIdMeta,
        ),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {seq};
  @override
  List<Set<GeneratedColumn>> get uniqueKeys => [
    {id},
  ];
  @override
  OutboxRow map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return OutboxRow(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      seq: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}seq'],
      )!,
      kind: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}kind'],
      )!,
      idempotencyKey: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}idempotency_key'],
      )!,
      payload: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}payload'],
      )!,
      createdAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}created_at'],
      )!,
      state: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}state'],
      )!,
      attempts: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}attempts'],
      )!,
      lastAttemptAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}last_attempt_at'],
      ),
      lastError: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}last_error'],
      ),
      orderId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}order_id'],
      ),
      billNumber: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}bill_number'],
      ),
      serverOrderId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}server_order_id'],
      ),
    );
  }

  @override
  $OutboxRowsTable createAlias(String alias) {
    return $OutboxRowsTable(attachedDatabase, alias);
  }
}

class OutboxRow extends DataClass implements Insertable<OutboxRow> {
  final String id;
  final int seq;
  final String kind;
  final String idempotencyKey;
  final String payload;
  final int createdAt;
  final String state;
  final int attempts;
  final int? lastAttemptAt;
  final String? lastError;
  final String? orderId;
  final String? billNumber;
  final String? serverOrderId;
  const OutboxRow({
    required this.id,
    required this.seq,
    required this.kind,
    required this.idempotencyKey,
    required this.payload,
    required this.createdAt,
    required this.state,
    required this.attempts,
    this.lastAttemptAt,
    this.lastError,
    this.orderId,
    this.billNumber,
    this.serverOrderId,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['seq'] = Variable<int>(seq);
    map['kind'] = Variable<String>(kind);
    map['idempotency_key'] = Variable<String>(idempotencyKey);
    map['payload'] = Variable<String>(payload);
    map['created_at'] = Variable<int>(createdAt);
    map['state'] = Variable<String>(state);
    map['attempts'] = Variable<int>(attempts);
    if (!nullToAbsent || lastAttemptAt != null) {
      map['last_attempt_at'] = Variable<int>(lastAttemptAt);
    }
    if (!nullToAbsent || lastError != null) {
      map['last_error'] = Variable<String>(lastError);
    }
    if (!nullToAbsent || orderId != null) {
      map['order_id'] = Variable<String>(orderId);
    }
    if (!nullToAbsent || billNumber != null) {
      map['bill_number'] = Variable<String>(billNumber);
    }
    if (!nullToAbsent || serverOrderId != null) {
      map['server_order_id'] = Variable<String>(serverOrderId);
    }
    return map;
  }

  OutboxRowsCompanion toCompanion(bool nullToAbsent) {
    return OutboxRowsCompanion(
      id: Value(id),
      seq: Value(seq),
      kind: Value(kind),
      idempotencyKey: Value(idempotencyKey),
      payload: Value(payload),
      createdAt: Value(createdAt),
      state: Value(state),
      attempts: Value(attempts),
      lastAttemptAt: lastAttemptAt == null && nullToAbsent
          ? const Value.absent()
          : Value(lastAttemptAt),
      lastError: lastError == null && nullToAbsent
          ? const Value.absent()
          : Value(lastError),
      orderId: orderId == null && nullToAbsent
          ? const Value.absent()
          : Value(orderId),
      billNumber: billNumber == null && nullToAbsent
          ? const Value.absent()
          : Value(billNumber),
      serverOrderId: serverOrderId == null && nullToAbsent
          ? const Value.absent()
          : Value(serverOrderId),
    );
  }

  factory OutboxRow.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return OutboxRow(
      id: serializer.fromJson<String>(json['id']),
      seq: serializer.fromJson<int>(json['seq']),
      kind: serializer.fromJson<String>(json['kind']),
      idempotencyKey: serializer.fromJson<String>(json['idempotencyKey']),
      payload: serializer.fromJson<String>(json['payload']),
      createdAt: serializer.fromJson<int>(json['createdAt']),
      state: serializer.fromJson<String>(json['state']),
      attempts: serializer.fromJson<int>(json['attempts']),
      lastAttemptAt: serializer.fromJson<int?>(json['lastAttemptAt']),
      lastError: serializer.fromJson<String?>(json['lastError']),
      orderId: serializer.fromJson<String?>(json['orderId']),
      billNumber: serializer.fromJson<String?>(json['billNumber']),
      serverOrderId: serializer.fromJson<String?>(json['serverOrderId']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'seq': serializer.toJson<int>(seq),
      'kind': serializer.toJson<String>(kind),
      'idempotencyKey': serializer.toJson<String>(idempotencyKey),
      'payload': serializer.toJson<String>(payload),
      'createdAt': serializer.toJson<int>(createdAt),
      'state': serializer.toJson<String>(state),
      'attempts': serializer.toJson<int>(attempts),
      'lastAttemptAt': serializer.toJson<int?>(lastAttemptAt),
      'lastError': serializer.toJson<String?>(lastError),
      'orderId': serializer.toJson<String?>(orderId),
      'billNumber': serializer.toJson<String?>(billNumber),
      'serverOrderId': serializer.toJson<String?>(serverOrderId),
    };
  }

  OutboxRow copyWith({
    String? id,
    int? seq,
    String? kind,
    String? idempotencyKey,
    String? payload,
    int? createdAt,
    String? state,
    int? attempts,
    Value<int?> lastAttemptAt = const Value.absent(),
    Value<String?> lastError = const Value.absent(),
    Value<String?> orderId = const Value.absent(),
    Value<String?> billNumber = const Value.absent(),
    Value<String?> serverOrderId = const Value.absent(),
  }) => OutboxRow(
    id: id ?? this.id,
    seq: seq ?? this.seq,
    kind: kind ?? this.kind,
    idempotencyKey: idempotencyKey ?? this.idempotencyKey,
    payload: payload ?? this.payload,
    createdAt: createdAt ?? this.createdAt,
    state: state ?? this.state,
    attempts: attempts ?? this.attempts,
    lastAttemptAt: lastAttemptAt.present
        ? lastAttemptAt.value
        : this.lastAttemptAt,
    lastError: lastError.present ? lastError.value : this.lastError,
    orderId: orderId.present ? orderId.value : this.orderId,
    billNumber: billNumber.present ? billNumber.value : this.billNumber,
    serverOrderId: serverOrderId.present
        ? serverOrderId.value
        : this.serverOrderId,
  );
  OutboxRow copyWithCompanion(OutboxRowsCompanion data) {
    return OutboxRow(
      id: data.id.present ? data.id.value : this.id,
      seq: data.seq.present ? data.seq.value : this.seq,
      kind: data.kind.present ? data.kind.value : this.kind,
      idempotencyKey: data.idempotencyKey.present
          ? data.idempotencyKey.value
          : this.idempotencyKey,
      payload: data.payload.present ? data.payload.value : this.payload,
      createdAt: data.createdAt.present ? data.createdAt.value : this.createdAt,
      state: data.state.present ? data.state.value : this.state,
      attempts: data.attempts.present ? data.attempts.value : this.attempts,
      lastAttemptAt: data.lastAttemptAt.present
          ? data.lastAttemptAt.value
          : this.lastAttemptAt,
      lastError: data.lastError.present ? data.lastError.value : this.lastError,
      orderId: data.orderId.present ? data.orderId.value : this.orderId,
      billNumber: data.billNumber.present
          ? data.billNumber.value
          : this.billNumber,
      serverOrderId: data.serverOrderId.present
          ? data.serverOrderId.value
          : this.serverOrderId,
    );
  }

  @override
  String toString() {
    return (StringBuffer('OutboxRow(')
          ..write('id: $id, ')
          ..write('seq: $seq, ')
          ..write('kind: $kind, ')
          ..write('idempotencyKey: $idempotencyKey, ')
          ..write('payload: $payload, ')
          ..write('createdAt: $createdAt, ')
          ..write('state: $state, ')
          ..write('attempts: $attempts, ')
          ..write('lastAttemptAt: $lastAttemptAt, ')
          ..write('lastError: $lastError, ')
          ..write('orderId: $orderId, ')
          ..write('billNumber: $billNumber, ')
          ..write('serverOrderId: $serverOrderId')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    seq,
    kind,
    idempotencyKey,
    payload,
    createdAt,
    state,
    attempts,
    lastAttemptAt,
    lastError,
    orderId,
    billNumber,
    serverOrderId,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is OutboxRow &&
          other.id == this.id &&
          other.seq == this.seq &&
          other.kind == this.kind &&
          other.idempotencyKey == this.idempotencyKey &&
          other.payload == this.payload &&
          other.createdAt == this.createdAt &&
          other.state == this.state &&
          other.attempts == this.attempts &&
          other.lastAttemptAt == this.lastAttemptAt &&
          other.lastError == this.lastError &&
          other.orderId == this.orderId &&
          other.billNumber == this.billNumber &&
          other.serverOrderId == this.serverOrderId);
}

class OutboxRowsCompanion extends UpdateCompanion<OutboxRow> {
  final Value<String> id;
  final Value<int> seq;
  final Value<String> kind;
  final Value<String> idempotencyKey;
  final Value<String> payload;
  final Value<int> createdAt;
  final Value<String> state;
  final Value<int> attempts;
  final Value<int?> lastAttemptAt;
  final Value<String?> lastError;
  final Value<String?> orderId;
  final Value<String?> billNumber;
  final Value<String?> serverOrderId;
  const OutboxRowsCompanion({
    this.id = const Value.absent(),
    this.seq = const Value.absent(),
    this.kind = const Value.absent(),
    this.idempotencyKey = const Value.absent(),
    this.payload = const Value.absent(),
    this.createdAt = const Value.absent(),
    this.state = const Value.absent(),
    this.attempts = const Value.absent(),
    this.lastAttemptAt = const Value.absent(),
    this.lastError = const Value.absent(),
    this.orderId = const Value.absent(),
    this.billNumber = const Value.absent(),
    this.serverOrderId = const Value.absent(),
  });
  OutboxRowsCompanion.insert({
    required String id,
    this.seq = const Value.absent(),
    required String kind,
    required String idempotencyKey,
    required String payload,
    required int createdAt,
    required String state,
    this.attempts = const Value.absent(),
    this.lastAttemptAt = const Value.absent(),
    this.lastError = const Value.absent(),
    this.orderId = const Value.absent(),
    this.billNumber = const Value.absent(),
    this.serverOrderId = const Value.absent(),
  }) : id = Value(id),
       kind = Value(kind),
       idempotencyKey = Value(idempotencyKey),
       payload = Value(payload),
       createdAt = Value(createdAt),
       state = Value(state);
  static Insertable<OutboxRow> custom({
    Expression<String>? id,
    Expression<int>? seq,
    Expression<String>? kind,
    Expression<String>? idempotencyKey,
    Expression<String>? payload,
    Expression<int>? createdAt,
    Expression<String>? state,
    Expression<int>? attempts,
    Expression<int>? lastAttemptAt,
    Expression<String>? lastError,
    Expression<String>? orderId,
    Expression<String>? billNumber,
    Expression<String>? serverOrderId,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (seq != null) 'seq': seq,
      if (kind != null) 'kind': kind,
      if (idempotencyKey != null) 'idempotency_key': idempotencyKey,
      if (payload != null) 'payload': payload,
      if (createdAt != null) 'created_at': createdAt,
      if (state != null) 'state': state,
      if (attempts != null) 'attempts': attempts,
      if (lastAttemptAt != null) 'last_attempt_at': lastAttemptAt,
      if (lastError != null) 'last_error': lastError,
      if (orderId != null) 'order_id': orderId,
      if (billNumber != null) 'bill_number': billNumber,
      if (serverOrderId != null) 'server_order_id': serverOrderId,
    });
  }

  OutboxRowsCompanion copyWith({
    Value<String>? id,
    Value<int>? seq,
    Value<String>? kind,
    Value<String>? idempotencyKey,
    Value<String>? payload,
    Value<int>? createdAt,
    Value<String>? state,
    Value<int>? attempts,
    Value<int?>? lastAttemptAt,
    Value<String?>? lastError,
    Value<String?>? orderId,
    Value<String?>? billNumber,
    Value<String?>? serverOrderId,
  }) {
    return OutboxRowsCompanion(
      id: id ?? this.id,
      seq: seq ?? this.seq,
      kind: kind ?? this.kind,
      idempotencyKey: idempotencyKey ?? this.idempotencyKey,
      payload: payload ?? this.payload,
      createdAt: createdAt ?? this.createdAt,
      state: state ?? this.state,
      attempts: attempts ?? this.attempts,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
      lastError: lastError ?? this.lastError,
      orderId: orderId ?? this.orderId,
      billNumber: billNumber ?? this.billNumber,
      serverOrderId: serverOrderId ?? this.serverOrderId,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (seq.present) {
      map['seq'] = Variable<int>(seq.value);
    }
    if (kind.present) {
      map['kind'] = Variable<String>(kind.value);
    }
    if (idempotencyKey.present) {
      map['idempotency_key'] = Variable<String>(idempotencyKey.value);
    }
    if (payload.present) {
      map['payload'] = Variable<String>(payload.value);
    }
    if (createdAt.present) {
      map['created_at'] = Variable<int>(createdAt.value);
    }
    if (state.present) {
      map['state'] = Variable<String>(state.value);
    }
    if (attempts.present) {
      map['attempts'] = Variable<int>(attempts.value);
    }
    if (lastAttemptAt.present) {
      map['last_attempt_at'] = Variable<int>(lastAttemptAt.value);
    }
    if (lastError.present) {
      map['last_error'] = Variable<String>(lastError.value);
    }
    if (orderId.present) {
      map['order_id'] = Variable<String>(orderId.value);
    }
    if (billNumber.present) {
      map['bill_number'] = Variable<String>(billNumber.value);
    }
    if (serverOrderId.present) {
      map['server_order_id'] = Variable<String>(serverOrderId.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('OutboxRowsCompanion(')
          ..write('id: $id, ')
          ..write('seq: $seq, ')
          ..write('kind: $kind, ')
          ..write('idempotencyKey: $idempotencyKey, ')
          ..write('payload: $payload, ')
          ..write('createdAt: $createdAt, ')
          ..write('state: $state, ')
          ..write('attempts: $attempts, ')
          ..write('lastAttemptAt: $lastAttemptAt, ')
          ..write('lastError: $lastError, ')
          ..write('orderId: $orderId, ')
          ..write('billNumber: $billNumber, ')
          ..write('serverOrderId: $serverOrderId')
          ..write(')'))
        .toString();
  }
}

class $AppMetaTable extends AppMeta with TableInfo<$AppMetaTable, AppMetaData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $AppMetaTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _keyMeta = const VerificationMeta('key');
  @override
  late final GeneratedColumn<String> key = GeneratedColumn<String>(
    'key',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _valueMeta = const VerificationMeta('value');
  @override
  late final GeneratedColumn<String> value = GeneratedColumn<String>(
    'value',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [key, value];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'app_meta';
  @override
  VerificationContext validateIntegrity(
    Insertable<AppMetaData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('key')) {
      context.handle(
        _keyMeta,
        key.isAcceptableOrUnknown(data['key']!, _keyMeta),
      );
    } else if (isInserting) {
      context.missing(_keyMeta);
    }
    if (data.containsKey('value')) {
      context.handle(
        _valueMeta,
        value.isAcceptableOrUnknown(data['value']!, _valueMeta),
      );
    } else if (isInserting) {
      context.missing(_valueMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {key};
  @override
  AppMetaData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return AppMetaData(
      key: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}key'],
      )!,
      value: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}value'],
      )!,
    );
  }

  @override
  $AppMetaTable createAlias(String alias) {
    return $AppMetaTable(attachedDatabase, alias);
  }
}

class AppMetaData extends DataClass implements Insertable<AppMetaData> {
  final String key;
  final String value;
  const AppMetaData({required this.key, required this.value});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['key'] = Variable<String>(key);
    map['value'] = Variable<String>(value);
    return map;
  }

  AppMetaCompanion toCompanion(bool nullToAbsent) {
    return AppMetaCompanion(key: Value(key), value: Value(value));
  }

  factory AppMetaData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return AppMetaData(
      key: serializer.fromJson<String>(json['key']),
      value: serializer.fromJson<String>(json['value']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'key': serializer.toJson<String>(key),
      'value': serializer.toJson<String>(value),
    };
  }

  AppMetaData copyWith({String? key, String? value}) =>
      AppMetaData(key: key ?? this.key, value: value ?? this.value);
  AppMetaData copyWithCompanion(AppMetaCompanion data) {
    return AppMetaData(
      key: data.key.present ? data.key.value : this.key,
      value: data.value.present ? data.value.value : this.value,
    );
  }

  @override
  String toString() {
    return (StringBuffer('AppMetaData(')
          ..write('key: $key, ')
          ..write('value: $value')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(key, value);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is AppMetaData &&
          other.key == this.key &&
          other.value == this.value);
}

class AppMetaCompanion extends UpdateCompanion<AppMetaData> {
  final Value<String> key;
  final Value<String> value;
  final Value<int> rowid;
  const AppMetaCompanion({
    this.key = const Value.absent(),
    this.value = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  AppMetaCompanion.insert({
    required String key,
    required String value,
    this.rowid = const Value.absent(),
  }) : key = Value(key),
       value = Value(value);
  static Insertable<AppMetaData> custom({
    Expression<String>? key,
    Expression<String>? value,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (key != null) 'key': key,
      if (value != null) 'value': value,
      if (rowid != null) 'rowid': rowid,
    });
  }

  AppMetaCompanion copyWith({
    Value<String>? key,
    Value<String>? value,
    Value<int>? rowid,
  }) {
    return AppMetaCompanion(
      key: key ?? this.key,
      value: value ?? this.value,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (key.present) {
      map['key'] = Variable<String>(key.value);
    }
    if (value.present) {
      map['value'] = Variable<String>(value.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('AppMetaCompanion(')
          ..write('key: $key, ')
          ..write('value: $value, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $MenuItemsTable extends MenuItems
    with TableInfo<$MenuItemsTable, MenuItemsData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $MenuItemsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _categoryIdMeta = const VerificationMeta(
    'categoryId',
  );
  @override
  late final GeneratedColumn<String> categoryId = GeneratedColumn<String>(
    'category_id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
    'name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nameNeMeta = const VerificationMeta('nameNe');
  @override
  late final GeneratedColumn<String> nameNe = GeneratedColumn<String>(
    'name_ne',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _descriptionMeta = const VerificationMeta(
    'description',
  );
  @override
  late final GeneratedColumn<String> description = GeneratedColumn<String>(
    'description',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _descriptionNeMeta = const VerificationMeta(
    'descriptionNe',
  );
  @override
  late final GeneratedColumn<String> descriptionNe = GeneratedColumn<String>(
    'description_ne',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  @override
  late final GeneratedColumnWithTypeConverter<Decimal, String> price =
      GeneratedColumn<String>(
        'price',
        aliasedName,
        false,
        type: DriftSqlType.string,
        requiredDuringInsert: true,
      ).withConverter<Decimal>($MenuItemsTable.$converterprice);
  static const VerificationMeta _imageUrlMeta = const VerificationMeta(
    'imageUrl',
  );
  @override
  late final GeneratedColumn<String> imageUrl = GeneratedColumn<String>(
    'image_url',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _isAvailableMeta = const VerificationMeta(
    'isAvailable',
  );
  @override
  late final GeneratedColumn<bool> isAvailable = GeneratedColumn<bool>(
    'is_available',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: true,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("is_available" IN (0, 1))',
    ),
  );
  static const VerificationMeta _isFeaturedMeta = const VerificationMeta(
    'isFeatured',
  );
  @override
  late final GeneratedColumn<bool> isFeatured = GeneratedColumn<bool>(
    'is_featured',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("is_featured" IN (0, 1))',
    ),
    defaultValue: const Constant(false),
  );
  static const VerificationMeta _isTodaysSpecialMeta = const VerificationMeta(
    'isTodaysSpecial',
  );
  @override
  late final GeneratedColumn<bool> isTodaysSpecial = GeneratedColumn<bool>(
    'is_todays_special',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("is_todays_special" IN (0, 1))',
    ),
    defaultValue: const Constant(false),
  );
  static const VerificationMeta _specialNoteMeta = const VerificationMeta(
    'specialNote',
  );
  @override
  late final GeneratedColumn<String> specialNote = GeneratedColumn<String>(
    'special_note',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _specialDiscountTypeMeta =
      const VerificationMeta('specialDiscountType');
  @override
  late final GeneratedColumn<String> specialDiscountType =
      GeneratedColumn<String>(
        'special_discount_type',
        aliasedName,
        true,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
      );
  @override
  late final GeneratedColumnWithTypeConverter<Decimal?, String>
  specialDiscountValue = GeneratedColumn<String>(
    'special_discount_value',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  ).withConverter<Decimal?>($MenuItemsTable.$converterspecialDiscountValuen);
  static const VerificationMeta _preparationTimeMinsMeta =
      const VerificationMeta('preparationTimeMins');
  @override
  late final GeneratedColumn<int> preparationTimeMins = GeneratedColumn<int>(
    'preparation_time_mins',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(10),
  );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<int> updatedAt = GeneratedColumn<int>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    categoryId,
    name,
    nameNe,
    description,
    descriptionNe,
    price,
    imageUrl,
    isAvailable,
    isFeatured,
    isTodaysSpecial,
    specialNote,
    specialDiscountType,
    specialDiscountValue,
    preparationTimeMins,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'menu_items';
  @override
  VerificationContext validateIntegrity(
    Insertable<MenuItemsData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('category_id')) {
      context.handle(
        _categoryIdMeta,
        categoryId.isAcceptableOrUnknown(data['category_id']!, _categoryIdMeta),
      );
    } else if (isInserting) {
      context.missing(_categoryIdMeta);
    }
    if (data.containsKey('name')) {
      context.handle(
        _nameMeta,
        name.isAcceptableOrUnknown(data['name']!, _nameMeta),
      );
    } else if (isInserting) {
      context.missing(_nameMeta);
    }
    if (data.containsKey('name_ne')) {
      context.handle(
        _nameNeMeta,
        nameNe.isAcceptableOrUnknown(data['name_ne']!, _nameNeMeta),
      );
    }
    if (data.containsKey('description')) {
      context.handle(
        _descriptionMeta,
        description.isAcceptableOrUnknown(
          data['description']!,
          _descriptionMeta,
        ),
      );
    }
    if (data.containsKey('description_ne')) {
      context.handle(
        _descriptionNeMeta,
        descriptionNe.isAcceptableOrUnknown(
          data['description_ne']!,
          _descriptionNeMeta,
        ),
      );
    }
    if (data.containsKey('image_url')) {
      context.handle(
        _imageUrlMeta,
        imageUrl.isAcceptableOrUnknown(data['image_url']!, _imageUrlMeta),
      );
    }
    if (data.containsKey('is_available')) {
      context.handle(
        _isAvailableMeta,
        isAvailable.isAcceptableOrUnknown(
          data['is_available']!,
          _isAvailableMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_isAvailableMeta);
    }
    if (data.containsKey('is_featured')) {
      context.handle(
        _isFeaturedMeta,
        isFeatured.isAcceptableOrUnknown(data['is_featured']!, _isFeaturedMeta),
      );
    }
    if (data.containsKey('is_todays_special')) {
      context.handle(
        _isTodaysSpecialMeta,
        isTodaysSpecial.isAcceptableOrUnknown(
          data['is_todays_special']!,
          _isTodaysSpecialMeta,
        ),
      );
    }
    if (data.containsKey('special_note')) {
      context.handle(
        _specialNoteMeta,
        specialNote.isAcceptableOrUnknown(
          data['special_note']!,
          _specialNoteMeta,
        ),
      );
    }
    if (data.containsKey('special_discount_type')) {
      context.handle(
        _specialDiscountTypeMeta,
        specialDiscountType.isAcceptableOrUnknown(
          data['special_discount_type']!,
          _specialDiscountTypeMeta,
        ),
      );
    }
    if (data.containsKey('preparation_time_mins')) {
      context.handle(
        _preparationTimeMinsMeta,
        preparationTimeMins.isAcceptableOrUnknown(
          data['preparation_time_mins']!,
          _preparationTimeMinsMeta,
        ),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  MenuItemsData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return MenuItemsData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      categoryId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}category_id'],
      )!,
      name: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name'],
      )!,
      nameNe: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name_ne'],
      ),
      description: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}description'],
      ),
      descriptionNe: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}description_ne'],
      ),
      price: $MenuItemsTable.$converterprice.fromSql(
        attachedDatabase.typeMapping.read(
          DriftSqlType.string,
          data['${effectivePrefix}price'],
        )!,
      ),
      imageUrl: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}image_url'],
      ),
      isAvailable: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}is_available'],
      )!,
      isFeatured: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}is_featured'],
      )!,
      isTodaysSpecial: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}is_todays_special'],
      )!,
      specialNote: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}special_note'],
      ),
      specialDiscountType: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}special_discount_type'],
      ),
      specialDiscountValue: $MenuItemsTable.$converterspecialDiscountValuen
          .fromSql(
            attachedDatabase.typeMapping.read(
              DriftSqlType.string,
              data['${effectivePrefix}special_discount_value'],
            ),
          ),
      preparationTimeMins: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}preparation_time_mins'],
      )!,
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $MenuItemsTable createAlias(String alias) {
    return $MenuItemsTable(attachedDatabase, alias);
  }

  static TypeConverter<Decimal, String> $converterprice =
      const DecimalConverter();
  static TypeConverter<Decimal, String> $converterspecialDiscountValue =
      const DecimalConverter();
  static TypeConverter<Decimal?, String?> $converterspecialDiscountValuen =
      NullAwareTypeConverter.wrap($converterspecialDiscountValue);
}

class MenuItemsData extends DataClass implements Insertable<MenuItemsData> {
  final String id;
  final String categoryId;
  final String name;
  final String? nameNe;
  final String? description;
  final String? descriptionNe;
  final Decimal price;
  final String? imageUrl;
  final bool isAvailable;
  final bool isFeatured;
  final bool isTodaysSpecial;
  final String? specialNote;
  final String? specialDiscountType;
  final Decimal? specialDiscountValue;
  final int preparationTimeMins;
  final int updatedAt;
  const MenuItemsData({
    required this.id,
    required this.categoryId,
    required this.name,
    this.nameNe,
    this.description,
    this.descriptionNe,
    required this.price,
    this.imageUrl,
    required this.isAvailable,
    required this.isFeatured,
    required this.isTodaysSpecial,
    this.specialNote,
    this.specialDiscountType,
    this.specialDiscountValue,
    required this.preparationTimeMins,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['category_id'] = Variable<String>(categoryId);
    map['name'] = Variable<String>(name);
    if (!nullToAbsent || nameNe != null) {
      map['name_ne'] = Variable<String>(nameNe);
    }
    if (!nullToAbsent || description != null) {
      map['description'] = Variable<String>(description);
    }
    if (!nullToAbsent || descriptionNe != null) {
      map['description_ne'] = Variable<String>(descriptionNe);
    }
    {
      map['price'] = Variable<String>(
        $MenuItemsTable.$converterprice.toSql(price),
      );
    }
    if (!nullToAbsent || imageUrl != null) {
      map['image_url'] = Variable<String>(imageUrl);
    }
    map['is_available'] = Variable<bool>(isAvailable);
    map['is_featured'] = Variable<bool>(isFeatured);
    map['is_todays_special'] = Variable<bool>(isTodaysSpecial);
    if (!nullToAbsent || specialNote != null) {
      map['special_note'] = Variable<String>(specialNote);
    }
    if (!nullToAbsent || specialDiscountType != null) {
      map['special_discount_type'] = Variable<String>(specialDiscountType);
    }
    if (!nullToAbsent || specialDiscountValue != null) {
      map['special_discount_value'] = Variable<String>(
        $MenuItemsTable.$converterspecialDiscountValuen.toSql(
          specialDiscountValue,
        ),
      );
    }
    map['preparation_time_mins'] = Variable<int>(preparationTimeMins);
    map['updated_at'] = Variable<int>(updatedAt);
    return map;
  }

  MenuItemsCompanion toCompanion(bool nullToAbsent) {
    return MenuItemsCompanion(
      id: Value(id),
      categoryId: Value(categoryId),
      name: Value(name),
      nameNe: nameNe == null && nullToAbsent
          ? const Value.absent()
          : Value(nameNe),
      description: description == null && nullToAbsent
          ? const Value.absent()
          : Value(description),
      descriptionNe: descriptionNe == null && nullToAbsent
          ? const Value.absent()
          : Value(descriptionNe),
      price: Value(price),
      imageUrl: imageUrl == null && nullToAbsent
          ? const Value.absent()
          : Value(imageUrl),
      isAvailable: Value(isAvailable),
      isFeatured: Value(isFeatured),
      isTodaysSpecial: Value(isTodaysSpecial),
      specialNote: specialNote == null && nullToAbsent
          ? const Value.absent()
          : Value(specialNote),
      specialDiscountType: specialDiscountType == null && nullToAbsent
          ? const Value.absent()
          : Value(specialDiscountType),
      specialDiscountValue: specialDiscountValue == null && nullToAbsent
          ? const Value.absent()
          : Value(specialDiscountValue),
      preparationTimeMins: Value(preparationTimeMins),
      updatedAt: Value(updatedAt),
    );
  }

  factory MenuItemsData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return MenuItemsData(
      id: serializer.fromJson<String>(json['id']),
      categoryId: serializer.fromJson<String>(json['categoryId']),
      name: serializer.fromJson<String>(json['name']),
      nameNe: serializer.fromJson<String?>(json['nameNe']),
      description: serializer.fromJson<String?>(json['description']),
      descriptionNe: serializer.fromJson<String?>(json['descriptionNe']),
      price: serializer.fromJson<Decimal>(json['price']),
      imageUrl: serializer.fromJson<String?>(json['imageUrl']),
      isAvailable: serializer.fromJson<bool>(json['isAvailable']),
      isFeatured: serializer.fromJson<bool>(json['isFeatured']),
      isTodaysSpecial: serializer.fromJson<bool>(json['isTodaysSpecial']),
      specialNote: serializer.fromJson<String?>(json['specialNote']),
      specialDiscountType: serializer.fromJson<String?>(
        json['specialDiscountType'],
      ),
      specialDiscountValue: serializer.fromJson<Decimal?>(
        json['specialDiscountValue'],
      ),
      preparationTimeMins: serializer.fromJson<int>(
        json['preparationTimeMins'],
      ),
      updatedAt: serializer.fromJson<int>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'categoryId': serializer.toJson<String>(categoryId),
      'name': serializer.toJson<String>(name),
      'nameNe': serializer.toJson<String?>(nameNe),
      'description': serializer.toJson<String?>(description),
      'descriptionNe': serializer.toJson<String?>(descriptionNe),
      'price': serializer.toJson<Decimal>(price),
      'imageUrl': serializer.toJson<String?>(imageUrl),
      'isAvailable': serializer.toJson<bool>(isAvailable),
      'isFeatured': serializer.toJson<bool>(isFeatured),
      'isTodaysSpecial': serializer.toJson<bool>(isTodaysSpecial),
      'specialNote': serializer.toJson<String?>(specialNote),
      'specialDiscountType': serializer.toJson<String?>(specialDiscountType),
      'specialDiscountValue': serializer.toJson<Decimal?>(specialDiscountValue),
      'preparationTimeMins': serializer.toJson<int>(preparationTimeMins),
      'updatedAt': serializer.toJson<int>(updatedAt),
    };
  }

  MenuItemsData copyWith({
    String? id,
    String? categoryId,
    String? name,
    Value<String?> nameNe = const Value.absent(),
    Value<String?> description = const Value.absent(),
    Value<String?> descriptionNe = const Value.absent(),
    Decimal? price,
    Value<String?> imageUrl = const Value.absent(),
    bool? isAvailable,
    bool? isFeatured,
    bool? isTodaysSpecial,
    Value<String?> specialNote = const Value.absent(),
    Value<String?> specialDiscountType = const Value.absent(),
    Value<Decimal?> specialDiscountValue = const Value.absent(),
    int? preparationTimeMins,
    int? updatedAt,
  }) => MenuItemsData(
    id: id ?? this.id,
    categoryId: categoryId ?? this.categoryId,
    name: name ?? this.name,
    nameNe: nameNe.present ? nameNe.value : this.nameNe,
    description: description.present ? description.value : this.description,
    descriptionNe: descriptionNe.present
        ? descriptionNe.value
        : this.descriptionNe,
    price: price ?? this.price,
    imageUrl: imageUrl.present ? imageUrl.value : this.imageUrl,
    isAvailable: isAvailable ?? this.isAvailable,
    isFeatured: isFeatured ?? this.isFeatured,
    isTodaysSpecial: isTodaysSpecial ?? this.isTodaysSpecial,
    specialNote: specialNote.present ? specialNote.value : this.specialNote,
    specialDiscountType: specialDiscountType.present
        ? specialDiscountType.value
        : this.specialDiscountType,
    specialDiscountValue: specialDiscountValue.present
        ? specialDiscountValue.value
        : this.specialDiscountValue,
    preparationTimeMins: preparationTimeMins ?? this.preparationTimeMins,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  MenuItemsData copyWithCompanion(MenuItemsCompanion data) {
    return MenuItemsData(
      id: data.id.present ? data.id.value : this.id,
      categoryId: data.categoryId.present
          ? data.categoryId.value
          : this.categoryId,
      name: data.name.present ? data.name.value : this.name,
      nameNe: data.nameNe.present ? data.nameNe.value : this.nameNe,
      description: data.description.present
          ? data.description.value
          : this.description,
      descriptionNe: data.descriptionNe.present
          ? data.descriptionNe.value
          : this.descriptionNe,
      price: data.price.present ? data.price.value : this.price,
      imageUrl: data.imageUrl.present ? data.imageUrl.value : this.imageUrl,
      isAvailable: data.isAvailable.present
          ? data.isAvailable.value
          : this.isAvailable,
      isFeatured: data.isFeatured.present
          ? data.isFeatured.value
          : this.isFeatured,
      isTodaysSpecial: data.isTodaysSpecial.present
          ? data.isTodaysSpecial.value
          : this.isTodaysSpecial,
      specialNote: data.specialNote.present
          ? data.specialNote.value
          : this.specialNote,
      specialDiscountType: data.specialDiscountType.present
          ? data.specialDiscountType.value
          : this.specialDiscountType,
      specialDiscountValue: data.specialDiscountValue.present
          ? data.specialDiscountValue.value
          : this.specialDiscountValue,
      preparationTimeMins: data.preparationTimeMins.present
          ? data.preparationTimeMins.value
          : this.preparationTimeMins,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('MenuItemsData(')
          ..write('id: $id, ')
          ..write('categoryId: $categoryId, ')
          ..write('name: $name, ')
          ..write('nameNe: $nameNe, ')
          ..write('description: $description, ')
          ..write('descriptionNe: $descriptionNe, ')
          ..write('price: $price, ')
          ..write('imageUrl: $imageUrl, ')
          ..write('isAvailable: $isAvailable, ')
          ..write('isFeatured: $isFeatured, ')
          ..write('isTodaysSpecial: $isTodaysSpecial, ')
          ..write('specialNote: $specialNote, ')
          ..write('specialDiscountType: $specialDiscountType, ')
          ..write('specialDiscountValue: $specialDiscountValue, ')
          ..write('preparationTimeMins: $preparationTimeMins, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    categoryId,
    name,
    nameNe,
    description,
    descriptionNe,
    price,
    imageUrl,
    isAvailable,
    isFeatured,
    isTodaysSpecial,
    specialNote,
    specialDiscountType,
    specialDiscountValue,
    preparationTimeMins,
    updatedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is MenuItemsData &&
          other.id == this.id &&
          other.categoryId == this.categoryId &&
          other.name == this.name &&
          other.nameNe == this.nameNe &&
          other.description == this.description &&
          other.descriptionNe == this.descriptionNe &&
          other.price == this.price &&
          other.imageUrl == this.imageUrl &&
          other.isAvailable == this.isAvailable &&
          other.isFeatured == this.isFeatured &&
          other.isTodaysSpecial == this.isTodaysSpecial &&
          other.specialNote == this.specialNote &&
          other.specialDiscountType == this.specialDiscountType &&
          other.specialDiscountValue == this.specialDiscountValue &&
          other.preparationTimeMins == this.preparationTimeMins &&
          other.updatedAt == this.updatedAt);
}

class MenuItemsCompanion extends UpdateCompanion<MenuItemsData> {
  final Value<String> id;
  final Value<String> categoryId;
  final Value<String> name;
  final Value<String?> nameNe;
  final Value<String?> description;
  final Value<String?> descriptionNe;
  final Value<Decimal> price;
  final Value<String?> imageUrl;
  final Value<bool> isAvailable;
  final Value<bool> isFeatured;
  final Value<bool> isTodaysSpecial;
  final Value<String?> specialNote;
  final Value<String?> specialDiscountType;
  final Value<Decimal?> specialDiscountValue;
  final Value<int> preparationTimeMins;
  final Value<int> updatedAt;
  final Value<int> rowid;
  const MenuItemsCompanion({
    this.id = const Value.absent(),
    this.categoryId = const Value.absent(),
    this.name = const Value.absent(),
    this.nameNe = const Value.absent(),
    this.description = const Value.absent(),
    this.descriptionNe = const Value.absent(),
    this.price = const Value.absent(),
    this.imageUrl = const Value.absent(),
    this.isAvailable = const Value.absent(),
    this.isFeatured = const Value.absent(),
    this.isTodaysSpecial = const Value.absent(),
    this.specialNote = const Value.absent(),
    this.specialDiscountType = const Value.absent(),
    this.specialDiscountValue = const Value.absent(),
    this.preparationTimeMins = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  MenuItemsCompanion.insert({
    required String id,
    required String categoryId,
    required String name,
    this.nameNe = const Value.absent(),
    this.description = const Value.absent(),
    this.descriptionNe = const Value.absent(),
    required Decimal price,
    this.imageUrl = const Value.absent(),
    required bool isAvailable,
    this.isFeatured = const Value.absent(),
    this.isTodaysSpecial = const Value.absent(),
    this.specialNote = const Value.absent(),
    this.specialDiscountType = const Value.absent(),
    this.specialDiscountValue = const Value.absent(),
    this.preparationTimeMins = const Value.absent(),
    required int updatedAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       categoryId = Value(categoryId),
       name = Value(name),
       price = Value(price),
       isAvailable = Value(isAvailable),
       updatedAt = Value(updatedAt);
  static Insertable<MenuItemsData> custom({
    Expression<String>? id,
    Expression<String>? categoryId,
    Expression<String>? name,
    Expression<String>? nameNe,
    Expression<String>? description,
    Expression<String>? descriptionNe,
    Expression<String>? price,
    Expression<String>? imageUrl,
    Expression<bool>? isAvailable,
    Expression<bool>? isFeatured,
    Expression<bool>? isTodaysSpecial,
    Expression<String>? specialNote,
    Expression<String>? specialDiscountType,
    Expression<String>? specialDiscountValue,
    Expression<int>? preparationTimeMins,
    Expression<int>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (categoryId != null) 'category_id': categoryId,
      if (name != null) 'name': name,
      if (nameNe != null) 'name_ne': nameNe,
      if (description != null) 'description': description,
      if (descriptionNe != null) 'description_ne': descriptionNe,
      if (price != null) 'price': price,
      if (imageUrl != null) 'image_url': imageUrl,
      if (isAvailable != null) 'is_available': isAvailable,
      if (isFeatured != null) 'is_featured': isFeatured,
      if (isTodaysSpecial != null) 'is_todays_special': isTodaysSpecial,
      if (specialNote != null) 'special_note': specialNote,
      if (specialDiscountType != null)
        'special_discount_type': specialDiscountType,
      if (specialDiscountValue != null)
        'special_discount_value': specialDiscountValue,
      if (preparationTimeMins != null)
        'preparation_time_mins': preparationTimeMins,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  MenuItemsCompanion copyWith({
    Value<String>? id,
    Value<String>? categoryId,
    Value<String>? name,
    Value<String?>? nameNe,
    Value<String?>? description,
    Value<String?>? descriptionNe,
    Value<Decimal>? price,
    Value<String?>? imageUrl,
    Value<bool>? isAvailable,
    Value<bool>? isFeatured,
    Value<bool>? isTodaysSpecial,
    Value<String?>? specialNote,
    Value<String?>? specialDiscountType,
    Value<Decimal?>? specialDiscountValue,
    Value<int>? preparationTimeMins,
    Value<int>? updatedAt,
    Value<int>? rowid,
  }) {
    return MenuItemsCompanion(
      id: id ?? this.id,
      categoryId: categoryId ?? this.categoryId,
      name: name ?? this.name,
      nameNe: nameNe ?? this.nameNe,
      description: description ?? this.description,
      descriptionNe: descriptionNe ?? this.descriptionNe,
      price: price ?? this.price,
      imageUrl: imageUrl ?? this.imageUrl,
      isAvailable: isAvailable ?? this.isAvailable,
      isFeatured: isFeatured ?? this.isFeatured,
      isTodaysSpecial: isTodaysSpecial ?? this.isTodaysSpecial,
      specialNote: specialNote ?? this.specialNote,
      specialDiscountType: specialDiscountType ?? this.specialDiscountType,
      specialDiscountValue: specialDiscountValue ?? this.specialDiscountValue,
      preparationTimeMins: preparationTimeMins ?? this.preparationTimeMins,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (categoryId.present) {
      map['category_id'] = Variable<String>(categoryId.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (nameNe.present) {
      map['name_ne'] = Variable<String>(nameNe.value);
    }
    if (description.present) {
      map['description'] = Variable<String>(description.value);
    }
    if (descriptionNe.present) {
      map['description_ne'] = Variable<String>(descriptionNe.value);
    }
    if (price.present) {
      map['price'] = Variable<String>(
        $MenuItemsTable.$converterprice.toSql(price.value),
      );
    }
    if (imageUrl.present) {
      map['image_url'] = Variable<String>(imageUrl.value);
    }
    if (isAvailable.present) {
      map['is_available'] = Variable<bool>(isAvailable.value);
    }
    if (isFeatured.present) {
      map['is_featured'] = Variable<bool>(isFeatured.value);
    }
    if (isTodaysSpecial.present) {
      map['is_todays_special'] = Variable<bool>(isTodaysSpecial.value);
    }
    if (specialNote.present) {
      map['special_note'] = Variable<String>(specialNote.value);
    }
    if (specialDiscountType.present) {
      map['special_discount_type'] = Variable<String>(
        specialDiscountType.value,
      );
    }
    if (specialDiscountValue.present) {
      map['special_discount_value'] = Variable<String>(
        $MenuItemsTable.$converterspecialDiscountValuen.toSql(
          specialDiscountValue.value,
        ),
      );
    }
    if (preparationTimeMins.present) {
      map['preparation_time_mins'] = Variable<int>(preparationTimeMins.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<int>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('MenuItemsCompanion(')
          ..write('id: $id, ')
          ..write('categoryId: $categoryId, ')
          ..write('name: $name, ')
          ..write('nameNe: $nameNe, ')
          ..write('description: $description, ')
          ..write('descriptionNe: $descriptionNe, ')
          ..write('price: $price, ')
          ..write('imageUrl: $imageUrl, ')
          ..write('isAvailable: $isAvailable, ')
          ..write('isFeatured: $isFeatured, ')
          ..write('isTodaysSpecial: $isTodaysSpecial, ')
          ..write('specialNote: $specialNote, ')
          ..write('specialDiscountType: $specialDiscountType, ')
          ..write('specialDiscountValue: $specialDiscountValue, ')
          ..write('preparationTimeMins: $preparationTimeMins, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $CafeCategoriesTable extends CafeCategories
    with TableInfo<$CafeCategoriesTable, CafeCategoriesData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CafeCategoriesTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
    'name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nameNeMeta = const VerificationMeta('nameNe');
  @override
  late final GeneratedColumn<String> nameNe = GeneratedColumn<String>(
    'name_ne',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _positionMeta = const VerificationMeta(
    'position',
  );
  @override
  late final GeneratedColumn<int> position = GeneratedColumn<int>(
    'position',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _isActiveMeta = const VerificationMeta(
    'isActive',
  );
  @override
  late final GeneratedColumn<bool> isActive = GeneratedColumn<bool>(
    'is_active',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("is_active" IN (0, 1))',
    ),
    defaultValue: const Constant(true),
  );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<int> updatedAt = GeneratedColumn<int>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    name,
    nameNe,
    position,
    isActive,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cafe_categories';
  @override
  VerificationContext validateIntegrity(
    Insertable<CafeCategoriesData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('name')) {
      context.handle(
        _nameMeta,
        name.isAcceptableOrUnknown(data['name']!, _nameMeta),
      );
    } else if (isInserting) {
      context.missing(_nameMeta);
    }
    if (data.containsKey('name_ne')) {
      context.handle(
        _nameNeMeta,
        nameNe.isAcceptableOrUnknown(data['name_ne']!, _nameNeMeta),
      );
    }
    if (data.containsKey('position')) {
      context.handle(
        _positionMeta,
        position.isAcceptableOrUnknown(data['position']!, _positionMeta),
      );
    } else if (isInserting) {
      context.missing(_positionMeta);
    }
    if (data.containsKey('is_active')) {
      context.handle(
        _isActiveMeta,
        isActive.isAcceptableOrUnknown(data['is_active']!, _isActiveMeta),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  CafeCategoriesData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CafeCategoriesData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      name: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name'],
      )!,
      nameNe: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name_ne'],
      ),
      position: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}position'],
      )!,
      isActive: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}is_active'],
      )!,
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $CafeCategoriesTable createAlias(String alias) {
    return $CafeCategoriesTable(attachedDatabase, alias);
  }
}

class CafeCategoriesData extends DataClass
    implements Insertable<CafeCategoriesData> {
  final String id;
  final String name;
  final String? nameNe;
  final int position;
  final bool isActive;
  final int updatedAt;
  const CafeCategoriesData({
    required this.id,
    required this.name,
    this.nameNe,
    required this.position,
    required this.isActive,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['name'] = Variable<String>(name);
    if (!nullToAbsent || nameNe != null) {
      map['name_ne'] = Variable<String>(nameNe);
    }
    map['position'] = Variable<int>(position);
    map['is_active'] = Variable<bool>(isActive);
    map['updated_at'] = Variable<int>(updatedAt);
    return map;
  }

  CafeCategoriesCompanion toCompanion(bool nullToAbsent) {
    return CafeCategoriesCompanion(
      id: Value(id),
      name: Value(name),
      nameNe: nameNe == null && nullToAbsent
          ? const Value.absent()
          : Value(nameNe),
      position: Value(position),
      isActive: Value(isActive),
      updatedAt: Value(updatedAt),
    );
  }

  factory CafeCategoriesData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CafeCategoriesData(
      id: serializer.fromJson<String>(json['id']),
      name: serializer.fromJson<String>(json['name']),
      nameNe: serializer.fromJson<String?>(json['nameNe']),
      position: serializer.fromJson<int>(json['position']),
      isActive: serializer.fromJson<bool>(json['isActive']),
      updatedAt: serializer.fromJson<int>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'name': serializer.toJson<String>(name),
      'nameNe': serializer.toJson<String?>(nameNe),
      'position': serializer.toJson<int>(position),
      'isActive': serializer.toJson<bool>(isActive),
      'updatedAt': serializer.toJson<int>(updatedAt),
    };
  }

  CafeCategoriesData copyWith({
    String? id,
    String? name,
    Value<String?> nameNe = const Value.absent(),
    int? position,
    bool? isActive,
    int? updatedAt,
  }) => CafeCategoriesData(
    id: id ?? this.id,
    name: name ?? this.name,
    nameNe: nameNe.present ? nameNe.value : this.nameNe,
    position: position ?? this.position,
    isActive: isActive ?? this.isActive,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  CafeCategoriesData copyWithCompanion(CafeCategoriesCompanion data) {
    return CafeCategoriesData(
      id: data.id.present ? data.id.value : this.id,
      name: data.name.present ? data.name.value : this.name,
      nameNe: data.nameNe.present ? data.nameNe.value : this.nameNe,
      position: data.position.present ? data.position.value : this.position,
      isActive: data.isActive.present ? data.isActive.value : this.isActive,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CafeCategoriesData(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('nameNe: $nameNe, ')
          ..write('position: $position, ')
          ..write('isActive: $isActive, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode =>
      Object.hash(id, name, nameNe, position, isActive, updatedAt);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CafeCategoriesData &&
          other.id == this.id &&
          other.name == this.name &&
          other.nameNe == this.nameNe &&
          other.position == this.position &&
          other.isActive == this.isActive &&
          other.updatedAt == this.updatedAt);
}

class CafeCategoriesCompanion extends UpdateCompanion<CafeCategoriesData> {
  final Value<String> id;
  final Value<String> name;
  final Value<String?> nameNe;
  final Value<int> position;
  final Value<bool> isActive;
  final Value<int> updatedAt;
  final Value<int> rowid;
  const CafeCategoriesCompanion({
    this.id = const Value.absent(),
    this.name = const Value.absent(),
    this.nameNe = const Value.absent(),
    this.position = const Value.absent(),
    this.isActive = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CafeCategoriesCompanion.insert({
    required String id,
    required String name,
    this.nameNe = const Value.absent(),
    required int position,
    this.isActive = const Value.absent(),
    required int updatedAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       name = Value(name),
       position = Value(position),
       updatedAt = Value(updatedAt);
  static Insertable<CafeCategoriesData> custom({
    Expression<String>? id,
    Expression<String>? name,
    Expression<String>? nameNe,
    Expression<int>? position,
    Expression<bool>? isActive,
    Expression<int>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (name != null) 'name': name,
      if (nameNe != null) 'name_ne': nameNe,
      if (position != null) 'position': position,
      if (isActive != null) 'is_active': isActive,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CafeCategoriesCompanion copyWith({
    Value<String>? id,
    Value<String>? name,
    Value<String?>? nameNe,
    Value<int>? position,
    Value<bool>? isActive,
    Value<int>? updatedAt,
    Value<int>? rowid,
  }) {
    return CafeCategoriesCompanion(
      id: id ?? this.id,
      name: name ?? this.name,
      nameNe: nameNe ?? this.nameNe,
      position: position ?? this.position,
      isActive: isActive ?? this.isActive,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (nameNe.present) {
      map['name_ne'] = Variable<String>(nameNe.value);
    }
    if (position.present) {
      map['position'] = Variable<int>(position.value);
    }
    if (isActive.present) {
      map['is_active'] = Variable<bool>(isActive.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<int>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CafeCategoriesCompanion(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('nameNe: $nameNe, ')
          ..write('position: $position, ')
          ..write('isActive: $isActive, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $CafeTablesTable extends CafeTables
    with TableInfo<$CafeTablesTable, CafeTablesData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CafeTablesTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _labelMeta = const VerificationMeta('label');
  @override
  late final GeneratedColumn<String> label = GeneratedColumn<String>(
    'label',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _statusMeta = const VerificationMeta('status');
  @override
  late final GeneratedColumn<String> status = GeneratedColumn<String>(
    'status',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _capacityMeta = const VerificationMeta(
    'capacity',
  );
  @override
  late final GeneratedColumn<int> capacity = GeneratedColumn<int>(
    'capacity',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(4),
  );
  static const VerificationMeta _qrTokenMeta = const VerificationMeta(
    'qrToken',
  );
  @override
  late final GeneratedColumn<String> qrToken = GeneratedColumn<String>(
    'qr_token',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _floorMeta = const VerificationMeta('floor');
  @override
  late final GeneratedColumn<String> floor = GeneratedColumn<String>(
    'floor',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _assignedStaffIdMeta = const VerificationMeta(
    'assignedStaffId',
  );
  @override
  late final GeneratedColumn<String> assignedStaffId = GeneratedColumn<String>(
    'assigned_staff_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _assignedStaffNameMeta = const VerificationMeta(
    'assignedStaffName',
  );
  @override
  late final GeneratedColumn<String> assignedStaffName =
      GeneratedColumn<String>(
        'assigned_staff_name',
        aliasedName,
        true,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
      );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<int> updatedAt = GeneratedColumn<int>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    label,
    status,
    capacity,
    qrToken,
    floor,
    assignedStaffId,
    assignedStaffName,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cafe_tables';
  @override
  VerificationContext validateIntegrity(
    Insertable<CafeTablesData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('label')) {
      context.handle(
        _labelMeta,
        label.isAcceptableOrUnknown(data['label']!, _labelMeta),
      );
    } else if (isInserting) {
      context.missing(_labelMeta);
    }
    if (data.containsKey('status')) {
      context.handle(
        _statusMeta,
        status.isAcceptableOrUnknown(data['status']!, _statusMeta),
      );
    } else if (isInserting) {
      context.missing(_statusMeta);
    }
    if (data.containsKey('capacity')) {
      context.handle(
        _capacityMeta,
        capacity.isAcceptableOrUnknown(data['capacity']!, _capacityMeta),
      );
    }
    if (data.containsKey('qr_token')) {
      context.handle(
        _qrTokenMeta,
        qrToken.isAcceptableOrUnknown(data['qr_token']!, _qrTokenMeta),
      );
    }
    if (data.containsKey('floor')) {
      context.handle(
        _floorMeta,
        floor.isAcceptableOrUnknown(data['floor']!, _floorMeta),
      );
    }
    if (data.containsKey('assigned_staff_id')) {
      context.handle(
        _assignedStaffIdMeta,
        assignedStaffId.isAcceptableOrUnknown(
          data['assigned_staff_id']!,
          _assignedStaffIdMeta,
        ),
      );
    }
    if (data.containsKey('assigned_staff_name')) {
      context.handle(
        _assignedStaffNameMeta,
        assignedStaffName.isAcceptableOrUnknown(
          data['assigned_staff_name']!,
          _assignedStaffNameMeta,
        ),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  CafeTablesData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CafeTablesData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      label: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}label'],
      )!,
      status: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}status'],
      )!,
      capacity: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}capacity'],
      )!,
      qrToken: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}qr_token'],
      ),
      floor: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}floor'],
      ),
      assignedStaffId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}assigned_staff_id'],
      ),
      assignedStaffName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}assigned_staff_name'],
      ),
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $CafeTablesTable createAlias(String alias) {
    return $CafeTablesTable(attachedDatabase, alias);
  }
}

class CafeTablesData extends DataClass implements Insertable<CafeTablesData> {
  final String id;
  final String label;
  final String status;
  final int capacity;
  final String? qrToken;
  final String? floor;
  final String? assignedStaffId;
  final String? assignedStaffName;
  final int updatedAt;
  const CafeTablesData({
    required this.id,
    required this.label,
    required this.status,
    required this.capacity,
    this.qrToken,
    this.floor,
    this.assignedStaffId,
    this.assignedStaffName,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['label'] = Variable<String>(label);
    map['status'] = Variable<String>(status);
    map['capacity'] = Variable<int>(capacity);
    if (!nullToAbsent || qrToken != null) {
      map['qr_token'] = Variable<String>(qrToken);
    }
    if (!nullToAbsent || floor != null) {
      map['floor'] = Variable<String>(floor);
    }
    if (!nullToAbsent || assignedStaffId != null) {
      map['assigned_staff_id'] = Variable<String>(assignedStaffId);
    }
    if (!nullToAbsent || assignedStaffName != null) {
      map['assigned_staff_name'] = Variable<String>(assignedStaffName);
    }
    map['updated_at'] = Variable<int>(updatedAt);
    return map;
  }

  CafeTablesCompanion toCompanion(bool nullToAbsent) {
    return CafeTablesCompanion(
      id: Value(id),
      label: Value(label),
      status: Value(status),
      capacity: Value(capacity),
      qrToken: qrToken == null && nullToAbsent
          ? const Value.absent()
          : Value(qrToken),
      floor: floor == null && nullToAbsent
          ? const Value.absent()
          : Value(floor),
      assignedStaffId: assignedStaffId == null && nullToAbsent
          ? const Value.absent()
          : Value(assignedStaffId),
      assignedStaffName: assignedStaffName == null && nullToAbsent
          ? const Value.absent()
          : Value(assignedStaffName),
      updatedAt: Value(updatedAt),
    );
  }

  factory CafeTablesData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CafeTablesData(
      id: serializer.fromJson<String>(json['id']),
      label: serializer.fromJson<String>(json['label']),
      status: serializer.fromJson<String>(json['status']),
      capacity: serializer.fromJson<int>(json['capacity']),
      qrToken: serializer.fromJson<String?>(json['qrToken']),
      floor: serializer.fromJson<String?>(json['floor']),
      assignedStaffId: serializer.fromJson<String?>(json['assignedStaffId']),
      assignedStaffName: serializer.fromJson<String?>(
        json['assignedStaffName'],
      ),
      updatedAt: serializer.fromJson<int>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'label': serializer.toJson<String>(label),
      'status': serializer.toJson<String>(status),
      'capacity': serializer.toJson<int>(capacity),
      'qrToken': serializer.toJson<String?>(qrToken),
      'floor': serializer.toJson<String?>(floor),
      'assignedStaffId': serializer.toJson<String?>(assignedStaffId),
      'assignedStaffName': serializer.toJson<String?>(assignedStaffName),
      'updatedAt': serializer.toJson<int>(updatedAt),
    };
  }

  CafeTablesData copyWith({
    String? id,
    String? label,
    String? status,
    int? capacity,
    Value<String?> qrToken = const Value.absent(),
    Value<String?> floor = const Value.absent(),
    Value<String?> assignedStaffId = const Value.absent(),
    Value<String?> assignedStaffName = const Value.absent(),
    int? updatedAt,
  }) => CafeTablesData(
    id: id ?? this.id,
    label: label ?? this.label,
    status: status ?? this.status,
    capacity: capacity ?? this.capacity,
    qrToken: qrToken.present ? qrToken.value : this.qrToken,
    floor: floor.present ? floor.value : this.floor,
    assignedStaffId: assignedStaffId.present
        ? assignedStaffId.value
        : this.assignedStaffId,
    assignedStaffName: assignedStaffName.present
        ? assignedStaffName.value
        : this.assignedStaffName,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  CafeTablesData copyWithCompanion(CafeTablesCompanion data) {
    return CafeTablesData(
      id: data.id.present ? data.id.value : this.id,
      label: data.label.present ? data.label.value : this.label,
      status: data.status.present ? data.status.value : this.status,
      capacity: data.capacity.present ? data.capacity.value : this.capacity,
      qrToken: data.qrToken.present ? data.qrToken.value : this.qrToken,
      floor: data.floor.present ? data.floor.value : this.floor,
      assignedStaffId: data.assignedStaffId.present
          ? data.assignedStaffId.value
          : this.assignedStaffId,
      assignedStaffName: data.assignedStaffName.present
          ? data.assignedStaffName.value
          : this.assignedStaffName,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CafeTablesData(')
          ..write('id: $id, ')
          ..write('label: $label, ')
          ..write('status: $status, ')
          ..write('capacity: $capacity, ')
          ..write('qrToken: $qrToken, ')
          ..write('floor: $floor, ')
          ..write('assignedStaffId: $assignedStaffId, ')
          ..write('assignedStaffName: $assignedStaffName, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    label,
    status,
    capacity,
    qrToken,
    floor,
    assignedStaffId,
    assignedStaffName,
    updatedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CafeTablesData &&
          other.id == this.id &&
          other.label == this.label &&
          other.status == this.status &&
          other.capacity == this.capacity &&
          other.qrToken == this.qrToken &&
          other.floor == this.floor &&
          other.assignedStaffId == this.assignedStaffId &&
          other.assignedStaffName == this.assignedStaffName &&
          other.updatedAt == this.updatedAt);
}

class CafeTablesCompanion extends UpdateCompanion<CafeTablesData> {
  final Value<String> id;
  final Value<String> label;
  final Value<String> status;
  final Value<int> capacity;
  final Value<String?> qrToken;
  final Value<String?> floor;
  final Value<String?> assignedStaffId;
  final Value<String?> assignedStaffName;
  final Value<int> updatedAt;
  final Value<int> rowid;
  const CafeTablesCompanion({
    this.id = const Value.absent(),
    this.label = const Value.absent(),
    this.status = const Value.absent(),
    this.capacity = const Value.absent(),
    this.qrToken = const Value.absent(),
    this.floor = const Value.absent(),
    this.assignedStaffId = const Value.absent(),
    this.assignedStaffName = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CafeTablesCompanion.insert({
    required String id,
    required String label,
    required String status,
    this.capacity = const Value.absent(),
    this.qrToken = const Value.absent(),
    this.floor = const Value.absent(),
    this.assignedStaffId = const Value.absent(),
    this.assignedStaffName = const Value.absent(),
    required int updatedAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       label = Value(label),
       status = Value(status),
       updatedAt = Value(updatedAt);
  static Insertable<CafeTablesData> custom({
    Expression<String>? id,
    Expression<String>? label,
    Expression<String>? status,
    Expression<int>? capacity,
    Expression<String>? qrToken,
    Expression<String>? floor,
    Expression<String>? assignedStaffId,
    Expression<String>? assignedStaffName,
    Expression<int>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (label != null) 'label': label,
      if (status != null) 'status': status,
      if (capacity != null) 'capacity': capacity,
      if (qrToken != null) 'qr_token': qrToken,
      if (floor != null) 'floor': floor,
      if (assignedStaffId != null) 'assigned_staff_id': assignedStaffId,
      if (assignedStaffName != null) 'assigned_staff_name': assignedStaffName,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CafeTablesCompanion copyWith({
    Value<String>? id,
    Value<String>? label,
    Value<String>? status,
    Value<int>? capacity,
    Value<String?>? qrToken,
    Value<String?>? floor,
    Value<String?>? assignedStaffId,
    Value<String?>? assignedStaffName,
    Value<int>? updatedAt,
    Value<int>? rowid,
  }) {
    return CafeTablesCompanion(
      id: id ?? this.id,
      label: label ?? this.label,
      status: status ?? this.status,
      capacity: capacity ?? this.capacity,
      qrToken: qrToken ?? this.qrToken,
      floor: floor ?? this.floor,
      assignedStaffId: assignedStaffId ?? this.assignedStaffId,
      assignedStaffName: assignedStaffName ?? this.assignedStaffName,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (label.present) {
      map['label'] = Variable<String>(label.value);
    }
    if (status.present) {
      map['status'] = Variable<String>(status.value);
    }
    if (capacity.present) {
      map['capacity'] = Variable<int>(capacity.value);
    }
    if (qrToken.present) {
      map['qr_token'] = Variable<String>(qrToken.value);
    }
    if (floor.present) {
      map['floor'] = Variable<String>(floor.value);
    }
    if (assignedStaffId.present) {
      map['assigned_staff_id'] = Variable<String>(assignedStaffId.value);
    }
    if (assignedStaffName.present) {
      map['assigned_staff_name'] = Variable<String>(assignedStaffName.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<int>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CafeTablesCompanion(')
          ..write('id: $id, ')
          ..write('label: $label, ')
          ..write('status: $status, ')
          ..write('capacity: $capacity, ')
          ..write('qrToken: $qrToken, ')
          ..write('floor: $floor, ')
          ..write('assignedStaffId: $assignedStaffId, ')
          ..write('assignedStaffName: $assignedStaffName, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $CafeSettingsTable extends CafeSettings
    with TableInfo<$CafeSettingsTable, CafeSettingsData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CafeSettingsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _cafeNameMeta = const VerificationMeta(
    'cafeName',
  );
  @override
  late final GeneratedColumn<String> cafeName = GeneratedColumn<String>(
    'cafe_name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _currencyMeta = const VerificationMeta(
    'currency',
  );
  @override
  late final GeneratedColumn<String> currency = GeneratedColumn<String>(
    'currency',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  @override
  late final GeneratedColumnWithTypeConverter<Decimal?, String>
  serviceChargePercent = GeneratedColumn<String>(
    'service_charge_percent',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  ).withConverter<Decimal?>($CafeSettingsTable.$converterserviceChargePercentn);
  @override
  late final GeneratedColumnWithTypeConverter<Decimal?, String> taxPercent =
      GeneratedColumn<String>(
        'tax_percent',
        aliasedName,
        true,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
      ).withConverter<Decimal?>($CafeSettingsTable.$convertertaxPercentn);
  static const VerificationMeta _cafeNameNeMeta = const VerificationMeta(
    'cafeNameNe',
  );
  @override
  late final GeneratedColumn<String> cafeNameNe = GeneratedColumn<String>(
    'cafe_name_ne',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _addressMeta = const VerificationMeta(
    'address',
  );
  @override
  late final GeneratedColumn<String> address = GeneratedColumn<String>(
    'address',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _phoneMeta = const VerificationMeta('phone');
  @override
  late final GeneratedColumn<String> phone = GeneratedColumn<String>(
    'phone',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _emailMeta = const VerificationMeta('email');
  @override
  late final GeneratedColumn<String> email = GeneratedColumn<String>(
    'email',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _panNumberMeta = const VerificationMeta(
    'panNumber',
  );
  @override
  late final GeneratedColumn<String> panNumber = GeneratedColumn<String>(
    'pan_number',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _logoUrlMeta = const VerificationMeta(
    'logoUrl',
  );
  @override
  late final GeneratedColumn<String> logoUrl = GeneratedColumn<String>(
    'logo_url',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _receiptFooterEnMeta = const VerificationMeta(
    'receiptFooterEn',
  );
  @override
  late final GeneratedColumn<String> receiptFooterEn = GeneratedColumn<String>(
    'receipt_footer_en',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _receiptFooterNeMeta = const VerificationMeta(
    'receiptFooterNe',
  );
  @override
  late final GeneratedColumn<String> receiptFooterNe = GeneratedColumn<String>(
    'receipt_footer_ne',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _timezoneMeta = const VerificationMeta(
    'timezone',
  );
  @override
  late final GeneratedColumn<String> timezone = GeneratedColumn<String>(
    'timezone',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
    defaultValue: const Constant('Asia/Kathmandu'),
  );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<int> updatedAt = GeneratedColumn<int>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    cafeName,
    currency,
    serviceChargePercent,
    taxPercent,
    cafeNameNe,
    address,
    phone,
    email,
    panNumber,
    logoUrl,
    receiptFooterEn,
    receiptFooterNe,
    timezone,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cafe_settings';
  @override
  VerificationContext validateIntegrity(
    Insertable<CafeSettingsData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('cafe_name')) {
      context.handle(
        _cafeNameMeta,
        cafeName.isAcceptableOrUnknown(data['cafe_name']!, _cafeNameMeta),
      );
    } else if (isInserting) {
      context.missing(_cafeNameMeta);
    }
    if (data.containsKey('currency')) {
      context.handle(
        _currencyMeta,
        currency.isAcceptableOrUnknown(data['currency']!, _currencyMeta),
      );
    } else if (isInserting) {
      context.missing(_currencyMeta);
    }
    if (data.containsKey('cafe_name_ne')) {
      context.handle(
        _cafeNameNeMeta,
        cafeNameNe.isAcceptableOrUnknown(
          data['cafe_name_ne']!,
          _cafeNameNeMeta,
        ),
      );
    }
    if (data.containsKey('address')) {
      context.handle(
        _addressMeta,
        address.isAcceptableOrUnknown(data['address']!, _addressMeta),
      );
    }
    if (data.containsKey('phone')) {
      context.handle(
        _phoneMeta,
        phone.isAcceptableOrUnknown(data['phone']!, _phoneMeta),
      );
    }
    if (data.containsKey('email')) {
      context.handle(
        _emailMeta,
        email.isAcceptableOrUnknown(data['email']!, _emailMeta),
      );
    }
    if (data.containsKey('pan_number')) {
      context.handle(
        _panNumberMeta,
        panNumber.isAcceptableOrUnknown(data['pan_number']!, _panNumberMeta),
      );
    }
    if (data.containsKey('logo_url')) {
      context.handle(
        _logoUrlMeta,
        logoUrl.isAcceptableOrUnknown(data['logo_url']!, _logoUrlMeta),
      );
    }
    if (data.containsKey('receipt_footer_en')) {
      context.handle(
        _receiptFooterEnMeta,
        receiptFooterEn.isAcceptableOrUnknown(
          data['receipt_footer_en']!,
          _receiptFooterEnMeta,
        ),
      );
    }
    if (data.containsKey('receipt_footer_ne')) {
      context.handle(
        _receiptFooterNeMeta,
        receiptFooterNe.isAcceptableOrUnknown(
          data['receipt_footer_ne']!,
          _receiptFooterNeMeta,
        ),
      );
    }
    if (data.containsKey('timezone')) {
      context.handle(
        _timezoneMeta,
        timezone.isAcceptableOrUnknown(data['timezone']!, _timezoneMeta),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  CafeSettingsData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CafeSettingsData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      cafeName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}cafe_name'],
      )!,
      currency: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}currency'],
      )!,
      serviceChargePercent: $CafeSettingsTable.$converterserviceChargePercentn
          .fromSql(
            attachedDatabase.typeMapping.read(
              DriftSqlType.string,
              data['${effectivePrefix}service_charge_percent'],
            ),
          ),
      taxPercent: $CafeSettingsTable.$convertertaxPercentn.fromSql(
        attachedDatabase.typeMapping.read(
          DriftSqlType.string,
          data['${effectivePrefix}tax_percent'],
        ),
      ),
      cafeNameNe: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}cafe_name_ne'],
      ),
      address: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}address'],
      ),
      phone: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}phone'],
      ),
      email: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}email'],
      ),
      panNumber: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}pan_number'],
      ),
      logoUrl: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}logo_url'],
      ),
      receiptFooterEn: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}receipt_footer_en'],
      ),
      receiptFooterNe: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}receipt_footer_ne'],
      ),
      timezone: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}timezone'],
      )!,
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $CafeSettingsTable createAlias(String alias) {
    return $CafeSettingsTable(attachedDatabase, alias);
  }

  static TypeConverter<Decimal, String> $converterserviceChargePercent =
      const DecimalConverter();
  static TypeConverter<Decimal?, String?> $converterserviceChargePercentn =
      NullAwareTypeConverter.wrap($converterserviceChargePercent);
  static TypeConverter<Decimal, String> $convertertaxPercent =
      const DecimalConverter();
  static TypeConverter<Decimal?, String?> $convertertaxPercentn =
      NullAwareTypeConverter.wrap($convertertaxPercent);
}

class CafeSettingsData extends DataClass
    implements Insertable<CafeSettingsData> {
  final String id;
  final String cafeName;
  final String currency;
  final Decimal? serviceChargePercent;
  final Decimal? taxPercent;
  final String? cafeNameNe;
  final String? address;
  final String? phone;
  final String? email;
  final String? panNumber;
  final String? logoUrl;
  final String? receiptFooterEn;
  final String? receiptFooterNe;
  final String timezone;
  final int updatedAt;
  const CafeSettingsData({
    required this.id,
    required this.cafeName,
    required this.currency,
    this.serviceChargePercent,
    this.taxPercent,
    this.cafeNameNe,
    this.address,
    this.phone,
    this.email,
    this.panNumber,
    this.logoUrl,
    this.receiptFooterEn,
    this.receiptFooterNe,
    required this.timezone,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['cafe_name'] = Variable<String>(cafeName);
    map['currency'] = Variable<String>(currency);
    if (!nullToAbsent || serviceChargePercent != null) {
      map['service_charge_percent'] = Variable<String>(
        $CafeSettingsTable.$converterserviceChargePercentn.toSql(
          serviceChargePercent,
        ),
      );
    }
    if (!nullToAbsent || taxPercent != null) {
      map['tax_percent'] = Variable<String>(
        $CafeSettingsTable.$convertertaxPercentn.toSql(taxPercent),
      );
    }
    if (!nullToAbsent || cafeNameNe != null) {
      map['cafe_name_ne'] = Variable<String>(cafeNameNe);
    }
    if (!nullToAbsent || address != null) {
      map['address'] = Variable<String>(address);
    }
    if (!nullToAbsent || phone != null) {
      map['phone'] = Variable<String>(phone);
    }
    if (!nullToAbsent || email != null) {
      map['email'] = Variable<String>(email);
    }
    if (!nullToAbsent || panNumber != null) {
      map['pan_number'] = Variable<String>(panNumber);
    }
    if (!nullToAbsent || logoUrl != null) {
      map['logo_url'] = Variable<String>(logoUrl);
    }
    if (!nullToAbsent || receiptFooterEn != null) {
      map['receipt_footer_en'] = Variable<String>(receiptFooterEn);
    }
    if (!nullToAbsent || receiptFooterNe != null) {
      map['receipt_footer_ne'] = Variable<String>(receiptFooterNe);
    }
    map['timezone'] = Variable<String>(timezone);
    map['updated_at'] = Variable<int>(updatedAt);
    return map;
  }

  CafeSettingsCompanion toCompanion(bool nullToAbsent) {
    return CafeSettingsCompanion(
      id: Value(id),
      cafeName: Value(cafeName),
      currency: Value(currency),
      serviceChargePercent: serviceChargePercent == null && nullToAbsent
          ? const Value.absent()
          : Value(serviceChargePercent),
      taxPercent: taxPercent == null && nullToAbsent
          ? const Value.absent()
          : Value(taxPercent),
      cafeNameNe: cafeNameNe == null && nullToAbsent
          ? const Value.absent()
          : Value(cafeNameNe),
      address: address == null && nullToAbsent
          ? const Value.absent()
          : Value(address),
      phone: phone == null && nullToAbsent
          ? const Value.absent()
          : Value(phone),
      email: email == null && nullToAbsent
          ? const Value.absent()
          : Value(email),
      panNumber: panNumber == null && nullToAbsent
          ? const Value.absent()
          : Value(panNumber),
      logoUrl: logoUrl == null && nullToAbsent
          ? const Value.absent()
          : Value(logoUrl),
      receiptFooterEn: receiptFooterEn == null && nullToAbsent
          ? const Value.absent()
          : Value(receiptFooterEn),
      receiptFooterNe: receiptFooterNe == null && nullToAbsent
          ? const Value.absent()
          : Value(receiptFooterNe),
      timezone: Value(timezone),
      updatedAt: Value(updatedAt),
    );
  }

  factory CafeSettingsData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CafeSettingsData(
      id: serializer.fromJson<String>(json['id']),
      cafeName: serializer.fromJson<String>(json['cafeName']),
      currency: serializer.fromJson<String>(json['currency']),
      serviceChargePercent: serializer.fromJson<Decimal?>(
        json['serviceChargePercent'],
      ),
      taxPercent: serializer.fromJson<Decimal?>(json['taxPercent']),
      cafeNameNe: serializer.fromJson<String?>(json['cafeNameNe']),
      address: serializer.fromJson<String?>(json['address']),
      phone: serializer.fromJson<String?>(json['phone']),
      email: serializer.fromJson<String?>(json['email']),
      panNumber: serializer.fromJson<String?>(json['panNumber']),
      logoUrl: serializer.fromJson<String?>(json['logoUrl']),
      receiptFooterEn: serializer.fromJson<String?>(json['receiptFooterEn']),
      receiptFooterNe: serializer.fromJson<String?>(json['receiptFooterNe']),
      timezone: serializer.fromJson<String>(json['timezone']),
      updatedAt: serializer.fromJson<int>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'cafeName': serializer.toJson<String>(cafeName),
      'currency': serializer.toJson<String>(currency),
      'serviceChargePercent': serializer.toJson<Decimal?>(serviceChargePercent),
      'taxPercent': serializer.toJson<Decimal?>(taxPercent),
      'cafeNameNe': serializer.toJson<String?>(cafeNameNe),
      'address': serializer.toJson<String?>(address),
      'phone': serializer.toJson<String?>(phone),
      'email': serializer.toJson<String?>(email),
      'panNumber': serializer.toJson<String?>(panNumber),
      'logoUrl': serializer.toJson<String?>(logoUrl),
      'receiptFooterEn': serializer.toJson<String?>(receiptFooterEn),
      'receiptFooterNe': serializer.toJson<String?>(receiptFooterNe),
      'timezone': serializer.toJson<String>(timezone),
      'updatedAt': serializer.toJson<int>(updatedAt),
    };
  }

  CafeSettingsData copyWith({
    String? id,
    String? cafeName,
    String? currency,
    Value<Decimal?> serviceChargePercent = const Value.absent(),
    Value<Decimal?> taxPercent = const Value.absent(),
    Value<String?> cafeNameNe = const Value.absent(),
    Value<String?> address = const Value.absent(),
    Value<String?> phone = const Value.absent(),
    Value<String?> email = const Value.absent(),
    Value<String?> panNumber = const Value.absent(),
    Value<String?> logoUrl = const Value.absent(),
    Value<String?> receiptFooterEn = const Value.absent(),
    Value<String?> receiptFooterNe = const Value.absent(),
    String? timezone,
    int? updatedAt,
  }) => CafeSettingsData(
    id: id ?? this.id,
    cafeName: cafeName ?? this.cafeName,
    currency: currency ?? this.currency,
    serviceChargePercent: serviceChargePercent.present
        ? serviceChargePercent.value
        : this.serviceChargePercent,
    taxPercent: taxPercent.present ? taxPercent.value : this.taxPercent,
    cafeNameNe: cafeNameNe.present ? cafeNameNe.value : this.cafeNameNe,
    address: address.present ? address.value : this.address,
    phone: phone.present ? phone.value : this.phone,
    email: email.present ? email.value : this.email,
    panNumber: panNumber.present ? panNumber.value : this.panNumber,
    logoUrl: logoUrl.present ? logoUrl.value : this.logoUrl,
    receiptFooterEn: receiptFooterEn.present
        ? receiptFooterEn.value
        : this.receiptFooterEn,
    receiptFooterNe: receiptFooterNe.present
        ? receiptFooterNe.value
        : this.receiptFooterNe,
    timezone: timezone ?? this.timezone,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  CafeSettingsData copyWithCompanion(CafeSettingsCompanion data) {
    return CafeSettingsData(
      id: data.id.present ? data.id.value : this.id,
      cafeName: data.cafeName.present ? data.cafeName.value : this.cafeName,
      currency: data.currency.present ? data.currency.value : this.currency,
      serviceChargePercent: data.serviceChargePercent.present
          ? data.serviceChargePercent.value
          : this.serviceChargePercent,
      taxPercent: data.taxPercent.present
          ? data.taxPercent.value
          : this.taxPercent,
      cafeNameNe: data.cafeNameNe.present
          ? data.cafeNameNe.value
          : this.cafeNameNe,
      address: data.address.present ? data.address.value : this.address,
      phone: data.phone.present ? data.phone.value : this.phone,
      email: data.email.present ? data.email.value : this.email,
      panNumber: data.panNumber.present ? data.panNumber.value : this.panNumber,
      logoUrl: data.logoUrl.present ? data.logoUrl.value : this.logoUrl,
      receiptFooterEn: data.receiptFooterEn.present
          ? data.receiptFooterEn.value
          : this.receiptFooterEn,
      receiptFooterNe: data.receiptFooterNe.present
          ? data.receiptFooterNe.value
          : this.receiptFooterNe,
      timezone: data.timezone.present ? data.timezone.value : this.timezone,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CafeSettingsData(')
          ..write('id: $id, ')
          ..write('cafeName: $cafeName, ')
          ..write('currency: $currency, ')
          ..write('serviceChargePercent: $serviceChargePercent, ')
          ..write('taxPercent: $taxPercent, ')
          ..write('cafeNameNe: $cafeNameNe, ')
          ..write('address: $address, ')
          ..write('phone: $phone, ')
          ..write('email: $email, ')
          ..write('panNumber: $panNumber, ')
          ..write('logoUrl: $logoUrl, ')
          ..write('receiptFooterEn: $receiptFooterEn, ')
          ..write('receiptFooterNe: $receiptFooterNe, ')
          ..write('timezone: $timezone, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    cafeName,
    currency,
    serviceChargePercent,
    taxPercent,
    cafeNameNe,
    address,
    phone,
    email,
    panNumber,
    logoUrl,
    receiptFooterEn,
    receiptFooterNe,
    timezone,
    updatedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CafeSettingsData &&
          other.id == this.id &&
          other.cafeName == this.cafeName &&
          other.currency == this.currency &&
          other.serviceChargePercent == this.serviceChargePercent &&
          other.taxPercent == this.taxPercent &&
          other.cafeNameNe == this.cafeNameNe &&
          other.address == this.address &&
          other.phone == this.phone &&
          other.email == this.email &&
          other.panNumber == this.panNumber &&
          other.logoUrl == this.logoUrl &&
          other.receiptFooterEn == this.receiptFooterEn &&
          other.receiptFooterNe == this.receiptFooterNe &&
          other.timezone == this.timezone &&
          other.updatedAt == this.updatedAt);
}

class CafeSettingsCompanion extends UpdateCompanion<CafeSettingsData> {
  final Value<String> id;
  final Value<String> cafeName;
  final Value<String> currency;
  final Value<Decimal?> serviceChargePercent;
  final Value<Decimal?> taxPercent;
  final Value<String?> cafeNameNe;
  final Value<String?> address;
  final Value<String?> phone;
  final Value<String?> email;
  final Value<String?> panNumber;
  final Value<String?> logoUrl;
  final Value<String?> receiptFooterEn;
  final Value<String?> receiptFooterNe;
  final Value<String> timezone;
  final Value<int> updatedAt;
  final Value<int> rowid;
  const CafeSettingsCompanion({
    this.id = const Value.absent(),
    this.cafeName = const Value.absent(),
    this.currency = const Value.absent(),
    this.serviceChargePercent = const Value.absent(),
    this.taxPercent = const Value.absent(),
    this.cafeNameNe = const Value.absent(),
    this.address = const Value.absent(),
    this.phone = const Value.absent(),
    this.email = const Value.absent(),
    this.panNumber = const Value.absent(),
    this.logoUrl = const Value.absent(),
    this.receiptFooterEn = const Value.absent(),
    this.receiptFooterNe = const Value.absent(),
    this.timezone = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CafeSettingsCompanion.insert({
    required String id,
    required String cafeName,
    required String currency,
    this.serviceChargePercent = const Value.absent(),
    this.taxPercent = const Value.absent(),
    this.cafeNameNe = const Value.absent(),
    this.address = const Value.absent(),
    this.phone = const Value.absent(),
    this.email = const Value.absent(),
    this.panNumber = const Value.absent(),
    this.logoUrl = const Value.absent(),
    this.receiptFooterEn = const Value.absent(),
    this.receiptFooterNe = const Value.absent(),
    this.timezone = const Value.absent(),
    required int updatedAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       cafeName = Value(cafeName),
       currency = Value(currency),
       updatedAt = Value(updatedAt);
  static Insertable<CafeSettingsData> custom({
    Expression<String>? id,
    Expression<String>? cafeName,
    Expression<String>? currency,
    Expression<String>? serviceChargePercent,
    Expression<String>? taxPercent,
    Expression<String>? cafeNameNe,
    Expression<String>? address,
    Expression<String>? phone,
    Expression<String>? email,
    Expression<String>? panNumber,
    Expression<String>? logoUrl,
    Expression<String>? receiptFooterEn,
    Expression<String>? receiptFooterNe,
    Expression<String>? timezone,
    Expression<int>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (cafeName != null) 'cafe_name': cafeName,
      if (currency != null) 'currency': currency,
      if (serviceChargePercent != null)
        'service_charge_percent': serviceChargePercent,
      if (taxPercent != null) 'tax_percent': taxPercent,
      if (cafeNameNe != null) 'cafe_name_ne': cafeNameNe,
      if (address != null) 'address': address,
      if (phone != null) 'phone': phone,
      if (email != null) 'email': email,
      if (panNumber != null) 'pan_number': panNumber,
      if (logoUrl != null) 'logo_url': logoUrl,
      if (receiptFooterEn != null) 'receipt_footer_en': receiptFooterEn,
      if (receiptFooterNe != null) 'receipt_footer_ne': receiptFooterNe,
      if (timezone != null) 'timezone': timezone,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CafeSettingsCompanion copyWith({
    Value<String>? id,
    Value<String>? cafeName,
    Value<String>? currency,
    Value<Decimal?>? serviceChargePercent,
    Value<Decimal?>? taxPercent,
    Value<String?>? cafeNameNe,
    Value<String?>? address,
    Value<String?>? phone,
    Value<String?>? email,
    Value<String?>? panNumber,
    Value<String?>? logoUrl,
    Value<String?>? receiptFooterEn,
    Value<String?>? receiptFooterNe,
    Value<String>? timezone,
    Value<int>? updatedAt,
    Value<int>? rowid,
  }) {
    return CafeSettingsCompanion(
      id: id ?? this.id,
      cafeName: cafeName ?? this.cafeName,
      currency: currency ?? this.currency,
      serviceChargePercent: serviceChargePercent ?? this.serviceChargePercent,
      taxPercent: taxPercent ?? this.taxPercent,
      cafeNameNe: cafeNameNe ?? this.cafeNameNe,
      address: address ?? this.address,
      phone: phone ?? this.phone,
      email: email ?? this.email,
      panNumber: panNumber ?? this.panNumber,
      logoUrl: logoUrl ?? this.logoUrl,
      receiptFooterEn: receiptFooterEn ?? this.receiptFooterEn,
      receiptFooterNe: receiptFooterNe ?? this.receiptFooterNe,
      timezone: timezone ?? this.timezone,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (cafeName.present) {
      map['cafe_name'] = Variable<String>(cafeName.value);
    }
    if (currency.present) {
      map['currency'] = Variable<String>(currency.value);
    }
    if (serviceChargePercent.present) {
      map['service_charge_percent'] = Variable<String>(
        $CafeSettingsTable.$converterserviceChargePercentn.toSql(
          serviceChargePercent.value,
        ),
      );
    }
    if (taxPercent.present) {
      map['tax_percent'] = Variable<String>(
        $CafeSettingsTable.$convertertaxPercentn.toSql(taxPercent.value),
      );
    }
    if (cafeNameNe.present) {
      map['cafe_name_ne'] = Variable<String>(cafeNameNe.value);
    }
    if (address.present) {
      map['address'] = Variable<String>(address.value);
    }
    if (phone.present) {
      map['phone'] = Variable<String>(phone.value);
    }
    if (email.present) {
      map['email'] = Variable<String>(email.value);
    }
    if (panNumber.present) {
      map['pan_number'] = Variable<String>(panNumber.value);
    }
    if (logoUrl.present) {
      map['logo_url'] = Variable<String>(logoUrl.value);
    }
    if (receiptFooterEn.present) {
      map['receipt_footer_en'] = Variable<String>(receiptFooterEn.value);
    }
    if (receiptFooterNe.present) {
      map['receipt_footer_ne'] = Variable<String>(receiptFooterNe.value);
    }
    if (timezone.present) {
      map['timezone'] = Variable<String>(timezone.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<int>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CafeSettingsCompanion(')
          ..write('id: $id, ')
          ..write('cafeName: $cafeName, ')
          ..write('currency: $currency, ')
          ..write('serviceChargePercent: $serviceChargePercent, ')
          ..write('taxPercent: $taxPercent, ')
          ..write('cafeNameNe: $cafeNameNe, ')
          ..write('address: $address, ')
          ..write('phone: $phone, ')
          ..write('email: $email, ')
          ..write('panNumber: $panNumber, ')
          ..write('logoUrl: $logoUrl, ')
          ..write('receiptFooterEn: $receiptFooterEn, ')
          ..write('receiptFooterNe: $receiptFooterNe, ')
          ..write('timezone: $timezone, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $CustomersTable extends Customers
    with TableInfo<$CustomersTable, CustomersData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CustomersTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
    'id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _phoneMeta = const VerificationMeta('phone');
  @override
  late final GeneratedColumn<String> phone = GeneratedColumn<String>(
    'phone',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
    'name',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _emailMeta = const VerificationMeta('email');
  @override
  late final GeneratedColumn<String> email = GeneratedColumn<String>(
    'email',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _pointsMeta = const VerificationMeta('points');
  @override
  late final GeneratedColumn<int> points = GeneratedColumn<int>(
    'points',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  static const VerificationMeta _totalVisitsMeta = const VerificationMeta(
    'totalVisits',
  );
  @override
  late final GeneratedColumn<int> totalVisits = GeneratedColumn<int>(
    'total_visits',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: false,
    defaultValue: const Constant(0),
  );
  @override
  late final GeneratedColumnWithTypeConverter<Decimal, String> lifetimeSpend =
      GeneratedColumn<String>(
        'lifetime_spend',
        aliasedName,
        false,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
        defaultValue: const Constant('0'),
      ).withConverter<Decimal>($CustomersTable.$converterlifetimeSpend);
  @override
  late final GeneratedColumnWithTypeConverter<Decimal, String> khataBalance =
      GeneratedColumn<String>(
        'khata_balance',
        aliasedName,
        false,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
        defaultValue: const Constant('0'),
      ).withConverter<Decimal>($CustomersTable.$converterkhataBalance);
  static const VerificationMeta _userIdMeta = const VerificationMeta('userId');
  @override
  late final GeneratedColumn<String> userId = GeneratedColumn<String>(
    'user_id',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _crmNoteMeta = const VerificationMeta(
    'crmNote',
  );
  @override
  late final GeneratedColumn<String> crmNote = GeneratedColumn<String>(
    'crm_note',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _updatedAtMeta = const VerificationMeta(
    'updatedAt',
  );
  @override
  late final GeneratedColumn<int> updatedAt = GeneratedColumn<int>(
    'updated_at',
    aliasedName,
    false,
    type: DriftSqlType.int,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    id,
    phone,
    name,
    email,
    points,
    totalVisits,
    lifetimeSpend,
    khataBalance,
    userId,
    crmNote,
    updatedAt,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'customers';
  @override
  VerificationContext validateIntegrity(
    Insertable<CustomersData> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('phone')) {
      context.handle(
        _phoneMeta,
        phone.isAcceptableOrUnknown(data['phone']!, _phoneMeta),
      );
    } else if (isInserting) {
      context.missing(_phoneMeta);
    }
    if (data.containsKey('name')) {
      context.handle(
        _nameMeta,
        name.isAcceptableOrUnknown(data['name']!, _nameMeta),
      );
    }
    if (data.containsKey('email')) {
      context.handle(
        _emailMeta,
        email.isAcceptableOrUnknown(data['email']!, _emailMeta),
      );
    }
    if (data.containsKey('points')) {
      context.handle(
        _pointsMeta,
        points.isAcceptableOrUnknown(data['points']!, _pointsMeta),
      );
    }
    if (data.containsKey('total_visits')) {
      context.handle(
        _totalVisitsMeta,
        totalVisits.isAcceptableOrUnknown(
          data['total_visits']!,
          _totalVisitsMeta,
        ),
      );
    }
    if (data.containsKey('user_id')) {
      context.handle(
        _userIdMeta,
        userId.isAcceptableOrUnknown(data['user_id']!, _userIdMeta),
      );
    }
    if (data.containsKey('crm_note')) {
      context.handle(
        _crmNoteMeta,
        crmNote.isAcceptableOrUnknown(data['crm_note']!, _crmNoteMeta),
      );
    }
    if (data.containsKey('updated_at')) {
      context.handle(
        _updatedAtMeta,
        updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta),
      );
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  CustomersData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CustomersData(
      id: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}id'],
      )!,
      phone: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}phone'],
      )!,
      name: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}name'],
      ),
      email: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}email'],
      ),
      points: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}points'],
      )!,
      totalVisits: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}total_visits'],
      )!,
      lifetimeSpend: $CustomersTable.$converterlifetimeSpend.fromSql(
        attachedDatabase.typeMapping.read(
          DriftSqlType.string,
          data['${effectivePrefix}lifetime_spend'],
        )!,
      ),
      khataBalance: $CustomersTable.$converterkhataBalance.fromSql(
        attachedDatabase.typeMapping.read(
          DriftSqlType.string,
          data['${effectivePrefix}khata_balance'],
        )!,
      ),
      userId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}user_id'],
      ),
      crmNote: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}crm_note'],
      ),
      updatedAt: attachedDatabase.typeMapping.read(
        DriftSqlType.int,
        data['${effectivePrefix}updated_at'],
      )!,
    );
  }

  @override
  $CustomersTable createAlias(String alias) {
    return $CustomersTable(attachedDatabase, alias);
  }

  static TypeConverter<Decimal, String> $converterlifetimeSpend =
      const DecimalConverter();
  static TypeConverter<Decimal, String> $converterkhataBalance =
      const DecimalConverter();
}

class CustomersData extends DataClass implements Insertable<CustomersData> {
  final String id;
  final String phone;
  final String? name;
  final String? email;
  final int points;
  final int totalVisits;
  final Decimal lifetimeSpend;
  final Decimal khataBalance;
  final String? userId;
  final String? crmNote;
  final int updatedAt;
  const CustomersData({
    required this.id,
    required this.phone,
    this.name,
    this.email,
    required this.points,
    required this.totalVisits,
    required this.lifetimeSpend,
    required this.khataBalance,
    this.userId,
    this.crmNote,
    required this.updatedAt,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['phone'] = Variable<String>(phone);
    if (!nullToAbsent || name != null) {
      map['name'] = Variable<String>(name);
    }
    if (!nullToAbsent || email != null) {
      map['email'] = Variable<String>(email);
    }
    map['points'] = Variable<int>(points);
    map['total_visits'] = Variable<int>(totalVisits);
    {
      map['lifetime_spend'] = Variable<String>(
        $CustomersTable.$converterlifetimeSpend.toSql(lifetimeSpend),
      );
    }
    {
      map['khata_balance'] = Variable<String>(
        $CustomersTable.$converterkhataBalance.toSql(khataBalance),
      );
    }
    if (!nullToAbsent || userId != null) {
      map['user_id'] = Variable<String>(userId);
    }
    if (!nullToAbsent || crmNote != null) {
      map['crm_note'] = Variable<String>(crmNote);
    }
    map['updated_at'] = Variable<int>(updatedAt);
    return map;
  }

  CustomersCompanion toCompanion(bool nullToAbsent) {
    return CustomersCompanion(
      id: Value(id),
      phone: Value(phone),
      name: name == null && nullToAbsent ? const Value.absent() : Value(name),
      email: email == null && nullToAbsent
          ? const Value.absent()
          : Value(email),
      points: Value(points),
      totalVisits: Value(totalVisits),
      lifetimeSpend: Value(lifetimeSpend),
      khataBalance: Value(khataBalance),
      userId: userId == null && nullToAbsent
          ? const Value.absent()
          : Value(userId),
      crmNote: crmNote == null && nullToAbsent
          ? const Value.absent()
          : Value(crmNote),
      updatedAt: Value(updatedAt),
    );
  }

  factory CustomersData.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CustomersData(
      id: serializer.fromJson<String>(json['id']),
      phone: serializer.fromJson<String>(json['phone']),
      name: serializer.fromJson<String?>(json['name']),
      email: serializer.fromJson<String?>(json['email']),
      points: serializer.fromJson<int>(json['points']),
      totalVisits: serializer.fromJson<int>(json['totalVisits']),
      lifetimeSpend: serializer.fromJson<Decimal>(json['lifetimeSpend']),
      khataBalance: serializer.fromJson<Decimal>(json['khataBalance']),
      userId: serializer.fromJson<String?>(json['userId']),
      crmNote: serializer.fromJson<String?>(json['crmNote']),
      updatedAt: serializer.fromJson<int>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'phone': serializer.toJson<String>(phone),
      'name': serializer.toJson<String?>(name),
      'email': serializer.toJson<String?>(email),
      'points': serializer.toJson<int>(points),
      'totalVisits': serializer.toJson<int>(totalVisits),
      'lifetimeSpend': serializer.toJson<Decimal>(lifetimeSpend),
      'khataBalance': serializer.toJson<Decimal>(khataBalance),
      'userId': serializer.toJson<String?>(userId),
      'crmNote': serializer.toJson<String?>(crmNote),
      'updatedAt': serializer.toJson<int>(updatedAt),
    };
  }

  CustomersData copyWith({
    String? id,
    String? phone,
    Value<String?> name = const Value.absent(),
    Value<String?> email = const Value.absent(),
    int? points,
    int? totalVisits,
    Decimal? lifetimeSpend,
    Decimal? khataBalance,
    Value<String?> userId = const Value.absent(),
    Value<String?> crmNote = const Value.absent(),
    int? updatedAt,
  }) => CustomersData(
    id: id ?? this.id,
    phone: phone ?? this.phone,
    name: name.present ? name.value : this.name,
    email: email.present ? email.value : this.email,
    points: points ?? this.points,
    totalVisits: totalVisits ?? this.totalVisits,
    lifetimeSpend: lifetimeSpend ?? this.lifetimeSpend,
    khataBalance: khataBalance ?? this.khataBalance,
    userId: userId.present ? userId.value : this.userId,
    crmNote: crmNote.present ? crmNote.value : this.crmNote,
    updatedAt: updatedAt ?? this.updatedAt,
  );
  CustomersData copyWithCompanion(CustomersCompanion data) {
    return CustomersData(
      id: data.id.present ? data.id.value : this.id,
      phone: data.phone.present ? data.phone.value : this.phone,
      name: data.name.present ? data.name.value : this.name,
      email: data.email.present ? data.email.value : this.email,
      points: data.points.present ? data.points.value : this.points,
      totalVisits: data.totalVisits.present
          ? data.totalVisits.value
          : this.totalVisits,
      lifetimeSpend: data.lifetimeSpend.present
          ? data.lifetimeSpend.value
          : this.lifetimeSpend,
      khataBalance: data.khataBalance.present
          ? data.khataBalance.value
          : this.khataBalance,
      userId: data.userId.present ? data.userId.value : this.userId,
      crmNote: data.crmNote.present ? data.crmNote.value : this.crmNote,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CustomersData(')
          ..write('id: $id, ')
          ..write('phone: $phone, ')
          ..write('name: $name, ')
          ..write('email: $email, ')
          ..write('points: $points, ')
          ..write('totalVisits: $totalVisits, ')
          ..write('lifetimeSpend: $lifetimeSpend, ')
          ..write('khataBalance: $khataBalance, ')
          ..write('userId: $userId, ')
          ..write('crmNote: $crmNote, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    id,
    phone,
    name,
    email,
    points,
    totalVisits,
    lifetimeSpend,
    khataBalance,
    userId,
    crmNote,
    updatedAt,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CustomersData &&
          other.id == this.id &&
          other.phone == this.phone &&
          other.name == this.name &&
          other.email == this.email &&
          other.points == this.points &&
          other.totalVisits == this.totalVisits &&
          other.lifetimeSpend == this.lifetimeSpend &&
          other.khataBalance == this.khataBalance &&
          other.userId == this.userId &&
          other.crmNote == this.crmNote &&
          other.updatedAt == this.updatedAt);
}

class CustomersCompanion extends UpdateCompanion<CustomersData> {
  final Value<String> id;
  final Value<String> phone;
  final Value<String?> name;
  final Value<String?> email;
  final Value<int> points;
  final Value<int> totalVisits;
  final Value<Decimal> lifetimeSpend;
  final Value<Decimal> khataBalance;
  final Value<String?> userId;
  final Value<String?> crmNote;
  final Value<int> updatedAt;
  final Value<int> rowid;
  const CustomersCompanion({
    this.id = const Value.absent(),
    this.phone = const Value.absent(),
    this.name = const Value.absent(),
    this.email = const Value.absent(),
    this.points = const Value.absent(),
    this.totalVisits = const Value.absent(),
    this.lifetimeSpend = const Value.absent(),
    this.khataBalance = const Value.absent(),
    this.userId = const Value.absent(),
    this.crmNote = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CustomersCompanion.insert({
    required String id,
    required String phone,
    this.name = const Value.absent(),
    this.email = const Value.absent(),
    this.points = const Value.absent(),
    this.totalVisits = const Value.absent(),
    this.lifetimeSpend = const Value.absent(),
    this.khataBalance = const Value.absent(),
    this.userId = const Value.absent(),
    this.crmNote = const Value.absent(),
    required int updatedAt,
    this.rowid = const Value.absent(),
  }) : id = Value(id),
       phone = Value(phone),
       updatedAt = Value(updatedAt);
  static Insertable<CustomersData> custom({
    Expression<String>? id,
    Expression<String>? phone,
    Expression<String>? name,
    Expression<String>? email,
    Expression<int>? points,
    Expression<int>? totalVisits,
    Expression<String>? lifetimeSpend,
    Expression<String>? khataBalance,
    Expression<String>? userId,
    Expression<String>? crmNote,
    Expression<int>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (phone != null) 'phone': phone,
      if (name != null) 'name': name,
      if (email != null) 'email': email,
      if (points != null) 'points': points,
      if (totalVisits != null) 'total_visits': totalVisits,
      if (lifetimeSpend != null) 'lifetime_spend': lifetimeSpend,
      if (khataBalance != null) 'khata_balance': khataBalance,
      if (userId != null) 'user_id': userId,
      if (crmNote != null) 'crm_note': crmNote,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CustomersCompanion copyWith({
    Value<String>? id,
    Value<String>? phone,
    Value<String?>? name,
    Value<String?>? email,
    Value<int>? points,
    Value<int>? totalVisits,
    Value<Decimal>? lifetimeSpend,
    Value<Decimal>? khataBalance,
    Value<String?>? userId,
    Value<String?>? crmNote,
    Value<int>? updatedAt,
    Value<int>? rowid,
  }) {
    return CustomersCompanion(
      id: id ?? this.id,
      phone: phone ?? this.phone,
      name: name ?? this.name,
      email: email ?? this.email,
      points: points ?? this.points,
      totalVisits: totalVisits ?? this.totalVisits,
      lifetimeSpend: lifetimeSpend ?? this.lifetimeSpend,
      khataBalance: khataBalance ?? this.khataBalance,
      userId: userId ?? this.userId,
      crmNote: crmNote ?? this.crmNote,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (phone.present) {
      map['phone'] = Variable<String>(phone.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (email.present) {
      map['email'] = Variable<String>(email.value);
    }
    if (points.present) {
      map['points'] = Variable<int>(points.value);
    }
    if (totalVisits.present) {
      map['total_visits'] = Variable<int>(totalVisits.value);
    }
    if (lifetimeSpend.present) {
      map['lifetime_spend'] = Variable<String>(
        $CustomersTable.$converterlifetimeSpend.toSql(lifetimeSpend.value),
      );
    }
    if (khataBalance.present) {
      map['khata_balance'] = Variable<String>(
        $CustomersTable.$converterkhataBalance.toSql(khataBalance.value),
      );
    }
    if (userId.present) {
      map['user_id'] = Variable<String>(userId.value);
    }
    if (crmNote.present) {
      map['crm_note'] = Variable<String>(crmNote.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<int>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CustomersCompanion(')
          ..write('id: $id, ')
          ..write('phone: $phone, ')
          ..write('name: $name, ')
          ..write('email: $email, ')
          ..write('points: $points, ')
          ..write('totalVisits: $totalVisits, ')
          ..write('lifetimeSpend: $lifetimeSpend, ')
          ..write('khataBalance: $khataBalance, ')
          ..write('userId: $userId, ')
          ..write('crmNote: $crmNote, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

abstract class _$SwadlinkDatabase extends GeneratedDatabase {
  _$SwadlinkDatabase(QueryExecutor e) : super(e);
  $SwadlinkDatabaseManager get managers => $SwadlinkDatabaseManager(this);
  late final $OutboxRowsTable outboxRows = $OutboxRowsTable(this);
  late final $AppMetaTable appMeta = $AppMetaTable(this);
  late final $MenuItemsTable menuItems = $MenuItemsTable(this);
  late final $CafeCategoriesTable cafeCategories = $CafeCategoriesTable(this);
  late final $CafeTablesTable cafeTables = $CafeTablesTable(this);
  late final $CafeSettingsTable cafeSettings = $CafeSettingsTable(this);
  late final $CustomersTable customers = $CustomersTable(this);
  late final Index outboxPendingIdx = Index(
    'outbox_pending_idx',
    'CREATE INDEX outbox_pending_idx ON outbox_entries (state, created_at, seq)',
  );
  @override
  Iterable<TableInfo<Table, Object?>> get allTables =>
      allSchemaEntities.whereType<TableInfo<Table, Object?>>();
  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => [
    outboxRows,
    appMeta,
    menuItems,
    cafeCategories,
    cafeTables,
    cafeSettings,
    customers,
    outboxPendingIdx,
  ];
}

typedef $$OutboxRowsTableCreateCompanionBuilder =
    OutboxRowsCompanion Function({
      required String id,
      Value<int> seq,
      required String kind,
      required String idempotencyKey,
      required String payload,
      required int createdAt,
      required String state,
      Value<int> attempts,
      Value<int?> lastAttemptAt,
      Value<String?> lastError,
      Value<String?> orderId,
      Value<String?> billNumber,
      Value<String?> serverOrderId,
    });
typedef $$OutboxRowsTableUpdateCompanionBuilder =
    OutboxRowsCompanion Function({
      Value<String> id,
      Value<int> seq,
      Value<String> kind,
      Value<String> idempotencyKey,
      Value<String> payload,
      Value<int> createdAt,
      Value<String> state,
      Value<int> attempts,
      Value<int?> lastAttemptAt,
      Value<String?> lastError,
      Value<String?> orderId,
      Value<String?> billNumber,
      Value<String?> serverOrderId,
    });

class $$OutboxRowsTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $OutboxRowsTable> {
  $$OutboxRowsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get seq => $composableBuilder(
    column: $table.seq,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get kind => $composableBuilder(
    column: $table.kind,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get payload => $composableBuilder(
    column: $table.payload,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get createdAt => $composableBuilder(
    column: $table.createdAt,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get state => $composableBuilder(
    column: $table.state,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get attempts => $composableBuilder(
    column: $table.attempts,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get lastAttemptAt => $composableBuilder(
    column: $table.lastAttemptAt,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get lastError => $composableBuilder(
    column: $table.lastError,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get orderId => $composableBuilder(
    column: $table.orderId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get billNumber => $composableBuilder(
    column: $table.billNumber,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get serverOrderId => $composableBuilder(
    column: $table.serverOrderId,
    builder: (column) => ColumnFilters(column),
  );
}

class $$OutboxRowsTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $OutboxRowsTable> {
  $$OutboxRowsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get seq => $composableBuilder(
    column: $table.seq,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get kind => $composableBuilder(
    column: $table.kind,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get payload => $composableBuilder(
    column: $table.payload,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get createdAt => $composableBuilder(
    column: $table.createdAt,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get state => $composableBuilder(
    column: $table.state,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get attempts => $composableBuilder(
    column: $table.attempts,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get lastAttemptAt => $composableBuilder(
    column: $table.lastAttemptAt,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lastError => $composableBuilder(
    column: $table.lastError,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get orderId => $composableBuilder(
    column: $table.orderId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get billNumber => $composableBuilder(
    column: $table.billNumber,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get serverOrderId => $composableBuilder(
    column: $table.serverOrderId,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$OutboxRowsTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $OutboxRowsTable> {
  $$OutboxRowsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<int> get seq =>
      $composableBuilder(column: $table.seq, builder: (column) => column);

  GeneratedColumn<String> get kind =>
      $composableBuilder(column: $table.kind, builder: (column) => column);

  GeneratedColumn<String> get idempotencyKey => $composableBuilder(
    column: $table.idempotencyKey,
    builder: (column) => column,
  );

  GeneratedColumn<String> get payload =>
      $composableBuilder(column: $table.payload, builder: (column) => column);

  GeneratedColumn<int> get createdAt =>
      $composableBuilder(column: $table.createdAt, builder: (column) => column);

  GeneratedColumn<String> get state =>
      $composableBuilder(column: $table.state, builder: (column) => column);

  GeneratedColumn<int> get attempts =>
      $composableBuilder(column: $table.attempts, builder: (column) => column);

  GeneratedColumn<int> get lastAttemptAt => $composableBuilder(
    column: $table.lastAttemptAt,
    builder: (column) => column,
  );

  GeneratedColumn<String> get lastError =>
      $composableBuilder(column: $table.lastError, builder: (column) => column);

  GeneratedColumn<String> get orderId =>
      $composableBuilder(column: $table.orderId, builder: (column) => column);

  GeneratedColumn<String> get billNumber => $composableBuilder(
    column: $table.billNumber,
    builder: (column) => column,
  );

  GeneratedColumn<String> get serverOrderId => $composableBuilder(
    column: $table.serverOrderId,
    builder: (column) => column,
  );
}

class $$OutboxRowsTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $OutboxRowsTable,
          OutboxRow,
          $$OutboxRowsTableFilterComposer,
          $$OutboxRowsTableOrderingComposer,
          $$OutboxRowsTableAnnotationComposer,
          $$OutboxRowsTableCreateCompanionBuilder,
          $$OutboxRowsTableUpdateCompanionBuilder,
          (
            OutboxRow,
            BaseReferences<_$SwadlinkDatabase, $OutboxRowsTable, OutboxRow>,
          ),
          OutboxRow,
          PrefetchHooks Function()
        > {
  $$OutboxRowsTableTableManager(_$SwadlinkDatabase db, $OutboxRowsTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$OutboxRowsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$OutboxRowsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$OutboxRowsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<int> seq = const Value.absent(),
                Value<String> kind = const Value.absent(),
                Value<String> idempotencyKey = const Value.absent(),
                Value<String> payload = const Value.absent(),
                Value<int> createdAt = const Value.absent(),
                Value<String> state = const Value.absent(),
                Value<int> attempts = const Value.absent(),
                Value<int?> lastAttemptAt = const Value.absent(),
                Value<String?> lastError = const Value.absent(),
                Value<String?> orderId = const Value.absent(),
                Value<String?> billNumber = const Value.absent(),
                Value<String?> serverOrderId = const Value.absent(),
              }) => OutboxRowsCompanion(
                id: id,
                seq: seq,
                kind: kind,
                idempotencyKey: idempotencyKey,
                payload: payload,
                createdAt: createdAt,
                state: state,
                attempts: attempts,
                lastAttemptAt: lastAttemptAt,
                lastError: lastError,
                orderId: orderId,
                billNumber: billNumber,
                serverOrderId: serverOrderId,
              ),
          createCompanionCallback:
              ({
                required String id,
                Value<int> seq = const Value.absent(),
                required String kind,
                required String idempotencyKey,
                required String payload,
                required int createdAt,
                required String state,
                Value<int> attempts = const Value.absent(),
                Value<int?> lastAttemptAt = const Value.absent(),
                Value<String?> lastError = const Value.absent(),
                Value<String?> orderId = const Value.absent(),
                Value<String?> billNumber = const Value.absent(),
                Value<String?> serverOrderId = const Value.absent(),
              }) => OutboxRowsCompanion.insert(
                id: id,
                seq: seq,
                kind: kind,
                idempotencyKey: idempotencyKey,
                payload: payload,
                createdAt: createdAt,
                state: state,
                attempts: attempts,
                lastAttemptAt: lastAttemptAt,
                lastError: lastError,
                orderId: orderId,
                billNumber: billNumber,
                serverOrderId: serverOrderId,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$OutboxRowsTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $OutboxRowsTable,
      OutboxRow,
      $$OutboxRowsTableFilterComposer,
      $$OutboxRowsTableOrderingComposer,
      $$OutboxRowsTableAnnotationComposer,
      $$OutboxRowsTableCreateCompanionBuilder,
      $$OutboxRowsTableUpdateCompanionBuilder,
      (
        OutboxRow,
        BaseReferences<_$SwadlinkDatabase, $OutboxRowsTable, OutboxRow>,
      ),
      OutboxRow,
      PrefetchHooks Function()
    >;
typedef $$AppMetaTableCreateCompanionBuilder =
    AppMetaCompanion Function({
      required String key,
      required String value,
      Value<int> rowid,
    });
typedef $$AppMetaTableUpdateCompanionBuilder =
    AppMetaCompanion Function({
      Value<String> key,
      Value<String> value,
      Value<int> rowid,
    });

class $$AppMetaTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $AppMetaTable> {
  $$AppMetaTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get key => $composableBuilder(
    column: $table.key,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get value => $composableBuilder(
    column: $table.value,
    builder: (column) => ColumnFilters(column),
  );
}

class $$AppMetaTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $AppMetaTable> {
  $$AppMetaTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get key => $composableBuilder(
    column: $table.key,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get value => $composableBuilder(
    column: $table.value,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$AppMetaTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $AppMetaTable> {
  $$AppMetaTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get key =>
      $composableBuilder(column: $table.key, builder: (column) => column);

  GeneratedColumn<String> get value =>
      $composableBuilder(column: $table.value, builder: (column) => column);
}

class $$AppMetaTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $AppMetaTable,
          AppMetaData,
          $$AppMetaTableFilterComposer,
          $$AppMetaTableOrderingComposer,
          $$AppMetaTableAnnotationComposer,
          $$AppMetaTableCreateCompanionBuilder,
          $$AppMetaTableUpdateCompanionBuilder,
          (
            AppMetaData,
            BaseReferences<_$SwadlinkDatabase, $AppMetaTable, AppMetaData>,
          ),
          AppMetaData,
          PrefetchHooks Function()
        > {
  $$AppMetaTableTableManager(_$SwadlinkDatabase db, $AppMetaTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$AppMetaTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$AppMetaTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$AppMetaTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> key = const Value.absent(),
                Value<String> value = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => AppMetaCompanion(key: key, value: value, rowid: rowid),
          createCompanionCallback:
              ({
                required String key,
                required String value,
                Value<int> rowid = const Value.absent(),
              }) =>
                  AppMetaCompanion.insert(key: key, value: value, rowid: rowid),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$AppMetaTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $AppMetaTable,
      AppMetaData,
      $$AppMetaTableFilterComposer,
      $$AppMetaTableOrderingComposer,
      $$AppMetaTableAnnotationComposer,
      $$AppMetaTableCreateCompanionBuilder,
      $$AppMetaTableUpdateCompanionBuilder,
      (
        AppMetaData,
        BaseReferences<_$SwadlinkDatabase, $AppMetaTable, AppMetaData>,
      ),
      AppMetaData,
      PrefetchHooks Function()
    >;
typedef $$MenuItemsTableCreateCompanionBuilder =
    MenuItemsCompanion Function({
      required String id,
      required String categoryId,
      required String name,
      Value<String?> nameNe,
      Value<String?> description,
      Value<String?> descriptionNe,
      required Decimal price,
      Value<String?> imageUrl,
      required bool isAvailable,
      Value<bool> isFeatured,
      Value<bool> isTodaysSpecial,
      Value<String?> specialNote,
      Value<String?> specialDiscountType,
      Value<Decimal?> specialDiscountValue,
      Value<int> preparationTimeMins,
      required int updatedAt,
      Value<int> rowid,
    });
typedef $$MenuItemsTableUpdateCompanionBuilder =
    MenuItemsCompanion Function({
      Value<String> id,
      Value<String> categoryId,
      Value<String> name,
      Value<String?> nameNe,
      Value<String?> description,
      Value<String?> descriptionNe,
      Value<Decimal> price,
      Value<String?> imageUrl,
      Value<bool> isAvailable,
      Value<bool> isFeatured,
      Value<bool> isTodaysSpecial,
      Value<String?> specialNote,
      Value<String?> specialDiscountType,
      Value<Decimal?> specialDiscountValue,
      Value<int> preparationTimeMins,
      Value<int> updatedAt,
      Value<int> rowid,
    });

class $$MenuItemsTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $MenuItemsTable> {
  $$MenuItemsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get categoryId => $composableBuilder(
    column: $table.categoryId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get nameNe => $composableBuilder(
    column: $table.nameNe,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get description => $composableBuilder(
    column: $table.description,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get descriptionNe => $composableBuilder(
    column: $table.descriptionNe,
    builder: (column) => ColumnFilters(column),
  );

  ColumnWithTypeConverterFilters<Decimal, Decimal, String> get price =>
      $composableBuilder(
        column: $table.price,
        builder: (column) => ColumnWithTypeConverterFilters(column),
      );

  ColumnFilters<String> get imageUrl => $composableBuilder(
    column: $table.imageUrl,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get isAvailable => $composableBuilder(
    column: $table.isAvailable,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get isFeatured => $composableBuilder(
    column: $table.isFeatured,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get isTodaysSpecial => $composableBuilder(
    column: $table.isTodaysSpecial,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get specialNote => $composableBuilder(
    column: $table.specialNote,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get specialDiscountType => $composableBuilder(
    column: $table.specialDiscountType,
    builder: (column) => ColumnFilters(column),
  );

  ColumnWithTypeConverterFilters<Decimal?, Decimal, String>
  get specialDiscountValue => $composableBuilder(
    column: $table.specialDiscountValue,
    builder: (column) => ColumnWithTypeConverterFilters(column),
  );

  ColumnFilters<int> get preparationTimeMins => $composableBuilder(
    column: $table.preparationTimeMins,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$MenuItemsTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $MenuItemsTable> {
  $$MenuItemsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get categoryId => $composableBuilder(
    column: $table.categoryId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get nameNe => $composableBuilder(
    column: $table.nameNe,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get description => $composableBuilder(
    column: $table.description,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get descriptionNe => $composableBuilder(
    column: $table.descriptionNe,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get price => $composableBuilder(
    column: $table.price,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get imageUrl => $composableBuilder(
    column: $table.imageUrl,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get isAvailable => $composableBuilder(
    column: $table.isAvailable,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get isFeatured => $composableBuilder(
    column: $table.isFeatured,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get isTodaysSpecial => $composableBuilder(
    column: $table.isTodaysSpecial,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get specialNote => $composableBuilder(
    column: $table.specialNote,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get specialDiscountType => $composableBuilder(
    column: $table.specialDiscountType,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get specialDiscountValue => $composableBuilder(
    column: $table.specialDiscountValue,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get preparationTimeMins => $composableBuilder(
    column: $table.preparationTimeMins,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$MenuItemsTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $MenuItemsTable> {
  $$MenuItemsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get categoryId => $composableBuilder(
    column: $table.categoryId,
    builder: (column) => column,
  );

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<String> get nameNe =>
      $composableBuilder(column: $table.nameNe, builder: (column) => column);

  GeneratedColumn<String> get description => $composableBuilder(
    column: $table.description,
    builder: (column) => column,
  );

  GeneratedColumn<String> get descriptionNe => $composableBuilder(
    column: $table.descriptionNe,
    builder: (column) => column,
  );

  GeneratedColumnWithTypeConverter<Decimal, String> get price =>
      $composableBuilder(column: $table.price, builder: (column) => column);

  GeneratedColumn<String> get imageUrl =>
      $composableBuilder(column: $table.imageUrl, builder: (column) => column);

  GeneratedColumn<bool> get isAvailable => $composableBuilder(
    column: $table.isAvailable,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get isFeatured => $composableBuilder(
    column: $table.isFeatured,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get isTodaysSpecial => $composableBuilder(
    column: $table.isTodaysSpecial,
    builder: (column) => column,
  );

  GeneratedColumn<String> get specialNote => $composableBuilder(
    column: $table.specialNote,
    builder: (column) => column,
  );

  GeneratedColumn<String> get specialDiscountType => $composableBuilder(
    column: $table.specialDiscountType,
    builder: (column) => column,
  );

  GeneratedColumnWithTypeConverter<Decimal?, String> get specialDiscountValue =>
      $composableBuilder(
        column: $table.specialDiscountValue,
        builder: (column) => column,
      );

  GeneratedColumn<int> get preparationTimeMins => $composableBuilder(
    column: $table.preparationTimeMins,
    builder: (column) => column,
  );

  GeneratedColumn<int> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$MenuItemsTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $MenuItemsTable,
          MenuItemsData,
          $$MenuItemsTableFilterComposer,
          $$MenuItemsTableOrderingComposer,
          $$MenuItemsTableAnnotationComposer,
          $$MenuItemsTableCreateCompanionBuilder,
          $$MenuItemsTableUpdateCompanionBuilder,
          (
            MenuItemsData,
            BaseReferences<_$SwadlinkDatabase, $MenuItemsTable, MenuItemsData>,
          ),
          MenuItemsData,
          PrefetchHooks Function()
        > {
  $$MenuItemsTableTableManager(_$SwadlinkDatabase db, $MenuItemsTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$MenuItemsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$MenuItemsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$MenuItemsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> categoryId = const Value.absent(),
                Value<String> name = const Value.absent(),
                Value<String?> nameNe = const Value.absent(),
                Value<String?> description = const Value.absent(),
                Value<String?> descriptionNe = const Value.absent(),
                Value<Decimal> price = const Value.absent(),
                Value<String?> imageUrl = const Value.absent(),
                Value<bool> isAvailable = const Value.absent(),
                Value<bool> isFeatured = const Value.absent(),
                Value<bool> isTodaysSpecial = const Value.absent(),
                Value<String?> specialNote = const Value.absent(),
                Value<String?> specialDiscountType = const Value.absent(),
                Value<Decimal?> specialDiscountValue = const Value.absent(),
                Value<int> preparationTimeMins = const Value.absent(),
                Value<int> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => MenuItemsCompanion(
                id: id,
                categoryId: categoryId,
                name: name,
                nameNe: nameNe,
                description: description,
                descriptionNe: descriptionNe,
                price: price,
                imageUrl: imageUrl,
                isAvailable: isAvailable,
                isFeatured: isFeatured,
                isTodaysSpecial: isTodaysSpecial,
                specialNote: specialNote,
                specialDiscountType: specialDiscountType,
                specialDiscountValue: specialDiscountValue,
                preparationTimeMins: preparationTimeMins,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String categoryId,
                required String name,
                Value<String?> nameNe = const Value.absent(),
                Value<String?> description = const Value.absent(),
                Value<String?> descriptionNe = const Value.absent(),
                required Decimal price,
                Value<String?> imageUrl = const Value.absent(),
                required bool isAvailable,
                Value<bool> isFeatured = const Value.absent(),
                Value<bool> isTodaysSpecial = const Value.absent(),
                Value<String?> specialNote = const Value.absent(),
                Value<String?> specialDiscountType = const Value.absent(),
                Value<Decimal?> specialDiscountValue = const Value.absent(),
                Value<int> preparationTimeMins = const Value.absent(),
                required int updatedAt,
                Value<int> rowid = const Value.absent(),
              }) => MenuItemsCompanion.insert(
                id: id,
                categoryId: categoryId,
                name: name,
                nameNe: nameNe,
                description: description,
                descriptionNe: descriptionNe,
                price: price,
                imageUrl: imageUrl,
                isAvailable: isAvailable,
                isFeatured: isFeatured,
                isTodaysSpecial: isTodaysSpecial,
                specialNote: specialNote,
                specialDiscountType: specialDiscountType,
                specialDiscountValue: specialDiscountValue,
                preparationTimeMins: preparationTimeMins,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$MenuItemsTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $MenuItemsTable,
      MenuItemsData,
      $$MenuItemsTableFilterComposer,
      $$MenuItemsTableOrderingComposer,
      $$MenuItemsTableAnnotationComposer,
      $$MenuItemsTableCreateCompanionBuilder,
      $$MenuItemsTableUpdateCompanionBuilder,
      (
        MenuItemsData,
        BaseReferences<_$SwadlinkDatabase, $MenuItemsTable, MenuItemsData>,
      ),
      MenuItemsData,
      PrefetchHooks Function()
    >;
typedef $$CafeCategoriesTableCreateCompanionBuilder =
    CafeCategoriesCompanion Function({
      required String id,
      required String name,
      Value<String?> nameNe,
      required int position,
      Value<bool> isActive,
      required int updatedAt,
      Value<int> rowid,
    });
typedef $$CafeCategoriesTableUpdateCompanionBuilder =
    CafeCategoriesCompanion Function({
      Value<String> id,
      Value<String> name,
      Value<String?> nameNe,
      Value<int> position,
      Value<bool> isActive,
      Value<int> updatedAt,
      Value<int> rowid,
    });

class $$CafeCategoriesTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $CafeCategoriesTable> {
  $$CafeCategoriesTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get nameNe => $composableBuilder(
    column: $table.nameNe,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get position => $composableBuilder(
    column: $table.position,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get isActive => $composableBuilder(
    column: $table.isActive,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CafeCategoriesTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $CafeCategoriesTable> {
  $$CafeCategoriesTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get nameNe => $composableBuilder(
    column: $table.nameNe,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get position => $composableBuilder(
    column: $table.position,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get isActive => $composableBuilder(
    column: $table.isActive,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CafeCategoriesTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $CafeCategoriesTable> {
  $$CafeCategoriesTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<String> get nameNe =>
      $composableBuilder(column: $table.nameNe, builder: (column) => column);

  GeneratedColumn<int> get position =>
      $composableBuilder(column: $table.position, builder: (column) => column);

  GeneratedColumn<bool> get isActive =>
      $composableBuilder(column: $table.isActive, builder: (column) => column);

  GeneratedColumn<int> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$CafeCategoriesTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $CafeCategoriesTable,
          CafeCategoriesData,
          $$CafeCategoriesTableFilterComposer,
          $$CafeCategoriesTableOrderingComposer,
          $$CafeCategoriesTableAnnotationComposer,
          $$CafeCategoriesTableCreateCompanionBuilder,
          $$CafeCategoriesTableUpdateCompanionBuilder,
          (
            CafeCategoriesData,
            BaseReferences<
              _$SwadlinkDatabase,
              $CafeCategoriesTable,
              CafeCategoriesData
            >,
          ),
          CafeCategoriesData,
          PrefetchHooks Function()
        > {
  $$CafeCategoriesTableTableManager(
    _$SwadlinkDatabase db,
    $CafeCategoriesTable table,
  ) : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CafeCategoriesTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CafeCategoriesTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CafeCategoriesTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> name = const Value.absent(),
                Value<String?> nameNe = const Value.absent(),
                Value<int> position = const Value.absent(),
                Value<bool> isActive = const Value.absent(),
                Value<int> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => CafeCategoriesCompanion(
                id: id,
                name: name,
                nameNe: nameNe,
                position: position,
                isActive: isActive,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String name,
                Value<String?> nameNe = const Value.absent(),
                required int position,
                Value<bool> isActive = const Value.absent(),
                required int updatedAt,
                Value<int> rowid = const Value.absent(),
              }) => CafeCategoriesCompanion.insert(
                id: id,
                name: name,
                nameNe: nameNe,
                position: position,
                isActive: isActive,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CafeCategoriesTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $CafeCategoriesTable,
      CafeCategoriesData,
      $$CafeCategoriesTableFilterComposer,
      $$CafeCategoriesTableOrderingComposer,
      $$CafeCategoriesTableAnnotationComposer,
      $$CafeCategoriesTableCreateCompanionBuilder,
      $$CafeCategoriesTableUpdateCompanionBuilder,
      (
        CafeCategoriesData,
        BaseReferences<
          _$SwadlinkDatabase,
          $CafeCategoriesTable,
          CafeCategoriesData
        >,
      ),
      CafeCategoriesData,
      PrefetchHooks Function()
    >;
typedef $$CafeTablesTableCreateCompanionBuilder =
    CafeTablesCompanion Function({
      required String id,
      required String label,
      required String status,
      Value<int> capacity,
      Value<String?> qrToken,
      Value<String?> floor,
      Value<String?> assignedStaffId,
      Value<String?> assignedStaffName,
      required int updatedAt,
      Value<int> rowid,
    });
typedef $$CafeTablesTableUpdateCompanionBuilder =
    CafeTablesCompanion Function({
      Value<String> id,
      Value<String> label,
      Value<String> status,
      Value<int> capacity,
      Value<String?> qrToken,
      Value<String?> floor,
      Value<String?> assignedStaffId,
      Value<String?> assignedStaffName,
      Value<int> updatedAt,
      Value<int> rowid,
    });

class $$CafeTablesTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $CafeTablesTable> {
  $$CafeTablesTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get label => $composableBuilder(
    column: $table.label,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get capacity => $composableBuilder(
    column: $table.capacity,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get qrToken => $composableBuilder(
    column: $table.qrToken,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get floor => $composableBuilder(
    column: $table.floor,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get assignedStaffId => $composableBuilder(
    column: $table.assignedStaffId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get assignedStaffName => $composableBuilder(
    column: $table.assignedStaffName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CafeTablesTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $CafeTablesTable> {
  $$CafeTablesTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get label => $composableBuilder(
    column: $table.label,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get status => $composableBuilder(
    column: $table.status,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get capacity => $composableBuilder(
    column: $table.capacity,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get qrToken => $composableBuilder(
    column: $table.qrToken,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get floor => $composableBuilder(
    column: $table.floor,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get assignedStaffId => $composableBuilder(
    column: $table.assignedStaffId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get assignedStaffName => $composableBuilder(
    column: $table.assignedStaffName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CafeTablesTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $CafeTablesTable> {
  $$CafeTablesTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get label =>
      $composableBuilder(column: $table.label, builder: (column) => column);

  GeneratedColumn<String> get status =>
      $composableBuilder(column: $table.status, builder: (column) => column);

  GeneratedColumn<int> get capacity =>
      $composableBuilder(column: $table.capacity, builder: (column) => column);

  GeneratedColumn<String> get qrToken =>
      $composableBuilder(column: $table.qrToken, builder: (column) => column);

  GeneratedColumn<String> get floor =>
      $composableBuilder(column: $table.floor, builder: (column) => column);

  GeneratedColumn<String> get assignedStaffId => $composableBuilder(
    column: $table.assignedStaffId,
    builder: (column) => column,
  );

  GeneratedColumn<String> get assignedStaffName => $composableBuilder(
    column: $table.assignedStaffName,
    builder: (column) => column,
  );

  GeneratedColumn<int> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$CafeTablesTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $CafeTablesTable,
          CafeTablesData,
          $$CafeTablesTableFilterComposer,
          $$CafeTablesTableOrderingComposer,
          $$CafeTablesTableAnnotationComposer,
          $$CafeTablesTableCreateCompanionBuilder,
          $$CafeTablesTableUpdateCompanionBuilder,
          (
            CafeTablesData,
            BaseReferences<
              _$SwadlinkDatabase,
              $CafeTablesTable,
              CafeTablesData
            >,
          ),
          CafeTablesData,
          PrefetchHooks Function()
        > {
  $$CafeTablesTableTableManager(_$SwadlinkDatabase db, $CafeTablesTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CafeTablesTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CafeTablesTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CafeTablesTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> label = const Value.absent(),
                Value<String> status = const Value.absent(),
                Value<int> capacity = const Value.absent(),
                Value<String?> qrToken = const Value.absent(),
                Value<String?> floor = const Value.absent(),
                Value<String?> assignedStaffId = const Value.absent(),
                Value<String?> assignedStaffName = const Value.absent(),
                Value<int> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => CafeTablesCompanion(
                id: id,
                label: label,
                status: status,
                capacity: capacity,
                qrToken: qrToken,
                floor: floor,
                assignedStaffId: assignedStaffId,
                assignedStaffName: assignedStaffName,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String label,
                required String status,
                Value<int> capacity = const Value.absent(),
                Value<String?> qrToken = const Value.absent(),
                Value<String?> floor = const Value.absent(),
                Value<String?> assignedStaffId = const Value.absent(),
                Value<String?> assignedStaffName = const Value.absent(),
                required int updatedAt,
                Value<int> rowid = const Value.absent(),
              }) => CafeTablesCompanion.insert(
                id: id,
                label: label,
                status: status,
                capacity: capacity,
                qrToken: qrToken,
                floor: floor,
                assignedStaffId: assignedStaffId,
                assignedStaffName: assignedStaffName,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CafeTablesTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $CafeTablesTable,
      CafeTablesData,
      $$CafeTablesTableFilterComposer,
      $$CafeTablesTableOrderingComposer,
      $$CafeTablesTableAnnotationComposer,
      $$CafeTablesTableCreateCompanionBuilder,
      $$CafeTablesTableUpdateCompanionBuilder,
      (
        CafeTablesData,
        BaseReferences<_$SwadlinkDatabase, $CafeTablesTable, CafeTablesData>,
      ),
      CafeTablesData,
      PrefetchHooks Function()
    >;
typedef $$CafeSettingsTableCreateCompanionBuilder =
    CafeSettingsCompanion Function({
      required String id,
      required String cafeName,
      required String currency,
      Value<Decimal?> serviceChargePercent,
      Value<Decimal?> taxPercent,
      Value<String?> cafeNameNe,
      Value<String?> address,
      Value<String?> phone,
      Value<String?> email,
      Value<String?> panNumber,
      Value<String?> logoUrl,
      Value<String?> receiptFooterEn,
      Value<String?> receiptFooterNe,
      Value<String> timezone,
      required int updatedAt,
      Value<int> rowid,
    });
typedef $$CafeSettingsTableUpdateCompanionBuilder =
    CafeSettingsCompanion Function({
      Value<String> id,
      Value<String> cafeName,
      Value<String> currency,
      Value<Decimal?> serviceChargePercent,
      Value<Decimal?> taxPercent,
      Value<String?> cafeNameNe,
      Value<String?> address,
      Value<String?> phone,
      Value<String?> email,
      Value<String?> panNumber,
      Value<String?> logoUrl,
      Value<String?> receiptFooterEn,
      Value<String?> receiptFooterNe,
      Value<String> timezone,
      Value<int> updatedAt,
      Value<int> rowid,
    });

class $$CafeSettingsTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $CafeSettingsTable> {
  $$CafeSettingsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get cafeName => $composableBuilder(
    column: $table.cafeName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get currency => $composableBuilder(
    column: $table.currency,
    builder: (column) => ColumnFilters(column),
  );

  ColumnWithTypeConverterFilters<Decimal?, Decimal, String>
  get serviceChargePercent => $composableBuilder(
    column: $table.serviceChargePercent,
    builder: (column) => ColumnWithTypeConverterFilters(column),
  );

  ColumnWithTypeConverterFilters<Decimal?, Decimal, String> get taxPercent =>
      $composableBuilder(
        column: $table.taxPercent,
        builder: (column) => ColumnWithTypeConverterFilters(column),
      );

  ColumnFilters<String> get cafeNameNe => $composableBuilder(
    column: $table.cafeNameNe,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get address => $composableBuilder(
    column: $table.address,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get phone => $composableBuilder(
    column: $table.phone,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get email => $composableBuilder(
    column: $table.email,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get panNumber => $composableBuilder(
    column: $table.panNumber,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get logoUrl => $composableBuilder(
    column: $table.logoUrl,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get receiptFooterEn => $composableBuilder(
    column: $table.receiptFooterEn,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get receiptFooterNe => $composableBuilder(
    column: $table.receiptFooterNe,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get timezone => $composableBuilder(
    column: $table.timezone,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CafeSettingsTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $CafeSettingsTable> {
  $$CafeSettingsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get cafeName => $composableBuilder(
    column: $table.cafeName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get currency => $composableBuilder(
    column: $table.currency,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get serviceChargePercent => $composableBuilder(
    column: $table.serviceChargePercent,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get taxPercent => $composableBuilder(
    column: $table.taxPercent,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get cafeNameNe => $composableBuilder(
    column: $table.cafeNameNe,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get address => $composableBuilder(
    column: $table.address,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get phone => $composableBuilder(
    column: $table.phone,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get email => $composableBuilder(
    column: $table.email,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get panNumber => $composableBuilder(
    column: $table.panNumber,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get logoUrl => $composableBuilder(
    column: $table.logoUrl,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get receiptFooterEn => $composableBuilder(
    column: $table.receiptFooterEn,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get receiptFooterNe => $composableBuilder(
    column: $table.receiptFooterNe,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get timezone => $composableBuilder(
    column: $table.timezone,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CafeSettingsTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $CafeSettingsTable> {
  $$CafeSettingsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get cafeName =>
      $composableBuilder(column: $table.cafeName, builder: (column) => column);

  GeneratedColumn<String> get currency =>
      $composableBuilder(column: $table.currency, builder: (column) => column);

  GeneratedColumnWithTypeConverter<Decimal?, String> get serviceChargePercent =>
      $composableBuilder(
        column: $table.serviceChargePercent,
        builder: (column) => column,
      );

  GeneratedColumnWithTypeConverter<Decimal?, String> get taxPercent =>
      $composableBuilder(
        column: $table.taxPercent,
        builder: (column) => column,
      );

  GeneratedColumn<String> get cafeNameNe => $composableBuilder(
    column: $table.cafeNameNe,
    builder: (column) => column,
  );

  GeneratedColumn<String> get address =>
      $composableBuilder(column: $table.address, builder: (column) => column);

  GeneratedColumn<String> get phone =>
      $composableBuilder(column: $table.phone, builder: (column) => column);

  GeneratedColumn<String> get email =>
      $composableBuilder(column: $table.email, builder: (column) => column);

  GeneratedColumn<String> get panNumber =>
      $composableBuilder(column: $table.panNumber, builder: (column) => column);

  GeneratedColumn<String> get logoUrl =>
      $composableBuilder(column: $table.logoUrl, builder: (column) => column);

  GeneratedColumn<String> get receiptFooterEn => $composableBuilder(
    column: $table.receiptFooterEn,
    builder: (column) => column,
  );

  GeneratedColumn<String> get receiptFooterNe => $composableBuilder(
    column: $table.receiptFooterNe,
    builder: (column) => column,
  );

  GeneratedColumn<String> get timezone =>
      $composableBuilder(column: $table.timezone, builder: (column) => column);

  GeneratedColumn<int> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$CafeSettingsTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $CafeSettingsTable,
          CafeSettingsData,
          $$CafeSettingsTableFilterComposer,
          $$CafeSettingsTableOrderingComposer,
          $$CafeSettingsTableAnnotationComposer,
          $$CafeSettingsTableCreateCompanionBuilder,
          $$CafeSettingsTableUpdateCompanionBuilder,
          (
            CafeSettingsData,
            BaseReferences<
              _$SwadlinkDatabase,
              $CafeSettingsTable,
              CafeSettingsData
            >,
          ),
          CafeSettingsData,
          PrefetchHooks Function()
        > {
  $$CafeSettingsTableTableManager(
    _$SwadlinkDatabase db,
    $CafeSettingsTable table,
  ) : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CafeSettingsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CafeSettingsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CafeSettingsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> cafeName = const Value.absent(),
                Value<String> currency = const Value.absent(),
                Value<Decimal?> serviceChargePercent = const Value.absent(),
                Value<Decimal?> taxPercent = const Value.absent(),
                Value<String?> cafeNameNe = const Value.absent(),
                Value<String?> address = const Value.absent(),
                Value<String?> phone = const Value.absent(),
                Value<String?> email = const Value.absent(),
                Value<String?> panNumber = const Value.absent(),
                Value<String?> logoUrl = const Value.absent(),
                Value<String?> receiptFooterEn = const Value.absent(),
                Value<String?> receiptFooterNe = const Value.absent(),
                Value<String> timezone = const Value.absent(),
                Value<int> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => CafeSettingsCompanion(
                id: id,
                cafeName: cafeName,
                currency: currency,
                serviceChargePercent: serviceChargePercent,
                taxPercent: taxPercent,
                cafeNameNe: cafeNameNe,
                address: address,
                phone: phone,
                email: email,
                panNumber: panNumber,
                logoUrl: logoUrl,
                receiptFooterEn: receiptFooterEn,
                receiptFooterNe: receiptFooterNe,
                timezone: timezone,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String cafeName,
                required String currency,
                Value<Decimal?> serviceChargePercent = const Value.absent(),
                Value<Decimal?> taxPercent = const Value.absent(),
                Value<String?> cafeNameNe = const Value.absent(),
                Value<String?> address = const Value.absent(),
                Value<String?> phone = const Value.absent(),
                Value<String?> email = const Value.absent(),
                Value<String?> panNumber = const Value.absent(),
                Value<String?> logoUrl = const Value.absent(),
                Value<String?> receiptFooterEn = const Value.absent(),
                Value<String?> receiptFooterNe = const Value.absent(),
                Value<String> timezone = const Value.absent(),
                required int updatedAt,
                Value<int> rowid = const Value.absent(),
              }) => CafeSettingsCompanion.insert(
                id: id,
                cafeName: cafeName,
                currency: currency,
                serviceChargePercent: serviceChargePercent,
                taxPercent: taxPercent,
                cafeNameNe: cafeNameNe,
                address: address,
                phone: phone,
                email: email,
                panNumber: panNumber,
                logoUrl: logoUrl,
                receiptFooterEn: receiptFooterEn,
                receiptFooterNe: receiptFooterNe,
                timezone: timezone,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CafeSettingsTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $CafeSettingsTable,
      CafeSettingsData,
      $$CafeSettingsTableFilterComposer,
      $$CafeSettingsTableOrderingComposer,
      $$CafeSettingsTableAnnotationComposer,
      $$CafeSettingsTableCreateCompanionBuilder,
      $$CafeSettingsTableUpdateCompanionBuilder,
      (
        CafeSettingsData,
        BaseReferences<
          _$SwadlinkDatabase,
          $CafeSettingsTable,
          CafeSettingsData
        >,
      ),
      CafeSettingsData,
      PrefetchHooks Function()
    >;
typedef $$CustomersTableCreateCompanionBuilder =
    CustomersCompanion Function({
      required String id,
      required String phone,
      Value<String?> name,
      Value<String?> email,
      Value<int> points,
      Value<int> totalVisits,
      Value<Decimal> lifetimeSpend,
      Value<Decimal> khataBalance,
      Value<String?> userId,
      Value<String?> crmNote,
      required int updatedAt,
      Value<int> rowid,
    });
typedef $$CustomersTableUpdateCompanionBuilder =
    CustomersCompanion Function({
      Value<String> id,
      Value<String> phone,
      Value<String?> name,
      Value<String?> email,
      Value<int> points,
      Value<int> totalVisits,
      Value<Decimal> lifetimeSpend,
      Value<Decimal> khataBalance,
      Value<String?> userId,
      Value<String?> crmNote,
      Value<int> updatedAt,
      Value<int> rowid,
    });

class $$CustomersTableFilterComposer
    extends Composer<_$SwadlinkDatabase, $CustomersTable> {
  $$CustomersTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get phone => $composableBuilder(
    column: $table.phone,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get email => $composableBuilder(
    column: $table.email,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get points => $composableBuilder(
    column: $table.points,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get totalVisits => $composableBuilder(
    column: $table.totalVisits,
    builder: (column) => ColumnFilters(column),
  );

  ColumnWithTypeConverterFilters<Decimal, Decimal, String> get lifetimeSpend =>
      $composableBuilder(
        column: $table.lifetimeSpend,
        builder: (column) => ColumnWithTypeConverterFilters(column),
      );

  ColumnWithTypeConverterFilters<Decimal, Decimal, String> get khataBalance =>
      $composableBuilder(
        column: $table.khataBalance,
        builder: (column) => ColumnWithTypeConverterFilters(column),
      );

  ColumnFilters<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get crmNote => $composableBuilder(
    column: $table.crmNote,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CustomersTableOrderingComposer
    extends Composer<_$SwadlinkDatabase, $CustomersTable> {
  $$CustomersTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
    column: $table.id,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get phone => $composableBuilder(
    column: $table.phone,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get name => $composableBuilder(
    column: $table.name,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get email => $composableBuilder(
    column: $table.email,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get points => $composableBuilder(
    column: $table.points,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get totalVisits => $composableBuilder(
    column: $table.totalVisits,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lifetimeSpend => $composableBuilder(
    column: $table.lifetimeSpend,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get khataBalance => $composableBuilder(
    column: $table.khataBalance,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get crmNote => $composableBuilder(
    column: $table.crmNote,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<int> get updatedAt => $composableBuilder(
    column: $table.updatedAt,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CustomersTableAnnotationComposer
    extends Composer<_$SwadlinkDatabase, $CustomersTable> {
  $$CustomersTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get phone =>
      $composableBuilder(column: $table.phone, builder: (column) => column);

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<String> get email =>
      $composableBuilder(column: $table.email, builder: (column) => column);

  GeneratedColumn<int> get points =>
      $composableBuilder(column: $table.points, builder: (column) => column);

  GeneratedColumn<int> get totalVisits => $composableBuilder(
    column: $table.totalVisits,
    builder: (column) => column,
  );

  GeneratedColumnWithTypeConverter<Decimal, String> get lifetimeSpend =>
      $composableBuilder(
        column: $table.lifetimeSpend,
        builder: (column) => column,
      );

  GeneratedColumnWithTypeConverter<Decimal, String> get khataBalance =>
      $composableBuilder(
        column: $table.khataBalance,
        builder: (column) => column,
      );

  GeneratedColumn<String> get userId =>
      $composableBuilder(column: $table.userId, builder: (column) => column);

  GeneratedColumn<String> get crmNote =>
      $composableBuilder(column: $table.crmNote, builder: (column) => column);

  GeneratedColumn<int> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$CustomersTableTableManager
    extends
        RootTableManager<
          _$SwadlinkDatabase,
          $CustomersTable,
          CustomersData,
          $$CustomersTableFilterComposer,
          $$CustomersTableOrderingComposer,
          $$CustomersTableAnnotationComposer,
          $$CustomersTableCreateCompanionBuilder,
          $$CustomersTableUpdateCompanionBuilder,
          (
            CustomersData,
            BaseReferences<_$SwadlinkDatabase, $CustomersTable, CustomersData>,
          ),
          CustomersData,
          PrefetchHooks Function()
        > {
  $$CustomersTableTableManager(_$SwadlinkDatabase db, $CustomersTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CustomersTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CustomersTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CustomersTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> id = const Value.absent(),
                Value<String> phone = const Value.absent(),
                Value<String?> name = const Value.absent(),
                Value<String?> email = const Value.absent(),
                Value<int> points = const Value.absent(),
                Value<int> totalVisits = const Value.absent(),
                Value<Decimal> lifetimeSpend = const Value.absent(),
                Value<Decimal> khataBalance = const Value.absent(),
                Value<String?> userId = const Value.absent(),
                Value<String?> crmNote = const Value.absent(),
                Value<int> updatedAt = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => CustomersCompanion(
                id: id,
                phone: phone,
                name: name,
                email: email,
                points: points,
                totalVisits: totalVisits,
                lifetimeSpend: lifetimeSpend,
                khataBalance: khataBalance,
                userId: userId,
                crmNote: crmNote,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String id,
                required String phone,
                Value<String?> name = const Value.absent(),
                Value<String?> email = const Value.absent(),
                Value<int> points = const Value.absent(),
                Value<int> totalVisits = const Value.absent(),
                Value<Decimal> lifetimeSpend = const Value.absent(),
                Value<Decimal> khataBalance = const Value.absent(),
                Value<String?> userId = const Value.absent(),
                Value<String?> crmNote = const Value.absent(),
                required int updatedAt,
                Value<int> rowid = const Value.absent(),
              }) => CustomersCompanion.insert(
                id: id,
                phone: phone,
                name: name,
                email: email,
                points: points,
                totalVisits: totalVisits,
                lifetimeSpend: lifetimeSpend,
                khataBalance: khataBalance,
                userId: userId,
                crmNote: crmNote,
                updatedAt: updatedAt,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map((e) => (e.readTable(table), BaseReferences(db, table, e)))
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CustomersTableProcessedTableManager =
    ProcessedTableManager<
      _$SwadlinkDatabase,
      $CustomersTable,
      CustomersData,
      $$CustomersTableFilterComposer,
      $$CustomersTableOrderingComposer,
      $$CustomersTableAnnotationComposer,
      $$CustomersTableCreateCompanionBuilder,
      $$CustomersTableUpdateCompanionBuilder,
      (
        CustomersData,
        BaseReferences<_$SwadlinkDatabase, $CustomersTable, CustomersData>,
      ),
      CustomersData,
      PrefetchHooks Function()
    >;

class $SwadlinkDatabaseManager {
  final _$SwadlinkDatabase _db;
  $SwadlinkDatabaseManager(this._db);
  $$OutboxRowsTableTableManager get outboxRows =>
      $$OutboxRowsTableTableManager(_db, _db.outboxRows);
  $$AppMetaTableTableManager get appMeta =>
      $$AppMetaTableTableManager(_db, _db.appMeta);
  $$MenuItemsTableTableManager get menuItems =>
      $$MenuItemsTableTableManager(_db, _db.menuItems);
  $$CafeCategoriesTableTableManager get cafeCategories =>
      $$CafeCategoriesTableTableManager(_db, _db.cafeCategories);
  $$CafeTablesTableTableManager get cafeTables =>
      $$CafeTablesTableTableManager(_db, _db.cafeTables);
  $$CafeSettingsTableTableManager get cafeSettings =>
      $$CafeSettingsTableTableManager(_db, _db.cafeSettings);
  $$CustomersTableTableManager get customers =>
      $$CustomersTableTableManager(_db, _db.customers);
}
