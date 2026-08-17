import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../providers.dart';

class DeepLinkSetupScreen extends ConsumerStatefulWidget { const DeepLinkSetupScreen({super.key, required this.code}); final String code; @override ConsumerState<DeepLinkSetupScreen> createState()=>_DeepLinkSetupState(); }
class _DeepLinkSetupState extends ConsumerState<DeepLinkSetupScreen> {
  @override void initState(){super.initState();WidgetsBinding.instance.addPostFrameCallback((_)async{final code=widget.code.trim().toLowerCase();if(code.isNotEmpty){await ref.read(sharedPreferencesProvider).setString('selectedCafeCode',code);ref.read(selectedCafeCodeProvider.notifier).state=code;}if(mounted)context.go('/login');});}
  @override Widget build(BuildContext context)=>const Scaffold(body:Center(child:CircularProgressIndicator()));
}
