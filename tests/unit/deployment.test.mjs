import {it,expect} from 'vitest';
import Diagnostics from '../../scripts/diagnose-online.cjs';
const expected={url:'https://unit.supabase.co',publishableKey:'sb_publishable_test'};
it('deployment diagnostics recognize configured public fields without returning their values',()=>{const result=Diagnostics.inspectConfig({enabled:true,...expected},expected);expect(result).toEqual({enabled:true,project:true,publishableKey:true,publicFieldsOnly:true,ok:true});expect(JSON.stringify(result)).not.toContain(expected.publishableKey);});
it.each([{enabled:false},{enabled:true,url:'https://wrong.supabase.co',publishableKey:expected.publishableKey},{enabled:true,url:expected.url,publishableKey:'wrong'}])('deployment diagnostics reject incomplete or mismatched project configuration',data=>{expect(Diagnostics.inspectConfig(data,expected).ok).toBe(false);});
it('unexpected response fields fail the check without logging secret contents',()=>{const value='sensitive-test-value',result=Diagnostics.inspectConfig({enabled:true,...expected,secret:value},expected);expect(result.publicFieldsOnly).toBe(false);expect(result.ok).toBe(false);expect(JSON.stringify(result)).not.toContain(value);});
